import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows, row } from '../segments/entry/fixtures'
import {
  openWaterDiscs,
  stationAt,
  stationLabels,
  stations,
} from '../segments/map/fixtures'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import type { ProjectMap, ProjectMapMarks } from './api'
import {
  connectedProjectMap,
  station11,
  station12,
  station21,
  station30,
} from './fixtures'
import {
  choose,
  drawing,
  openProjectMap,
  signedInForEachTest,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// The project map with marks for the stations with the ids given, own marks and combined ones alike.
function withMarks(map: ProjectMap, marks: Record<number, ProjectMapMarks>) {
  return {
    ...map,
    groups: map.groups.map(({ segments }) => ({
      segments: segments.map((segment) => ({
        ...segment,
        stations: segment.stations.map((station) =>
          station.id in marks
            ? {
                ...station,
                ...marks[station.id],
                combinedMarks: marks[station.id],
              }
            : station,
        ),
      })),
    })),
  }
}

// A response the API holds back until land is called with it.
function heldResponse() {
  let land: (landed: Response) => void = () => {}
  const response = new Promise<Response>((resolve) => {
    land = resolve
  })
  return {
    response,
    land: (landed: Response) =>
      act(async () => {
        land(landed)
        await response
      }),
  }
}

const saved = () => new Response(null, { status: 204 })

// Opens project 7's project map, before segment 3 is connected, with the API answering each request to set marks with
// set, given what was sent, and each later load of the project map with after.
function openMap(
  set: (sent: { stationId: number }) => Promise<Response>,
  after: ProjectMap = connectedProjectMap().apart,
  before: ProjectMap = connectedProjectMap().apart,
) {
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'PUT') {
      return set(JSON.parse(init.body as string) as { stationId: number })
    }
    loads += 1
    return jsonResponse(loads === 1 ? before : after)
  })
}

// Taps the station drawn at index, as a finger does, which doesn't hover.
const tapStation = (user: UserEvent, index: number) =>
  user.pointer({
    keys: '[TouchA]',
    target: draggable(drawing()),
    coords: stationAt(index),
  })

// The test environment has no pointer capture, which a touch on the drawing takes.
function draggable(element: HTMLElement) {
  element.setPointerCapture = vi.fn()
  return element
}

const selector = () =>
  screen.getByRole('combobox', { name: 'Segment', hidden: true })

const drawnWithT = () => stationLabels().length

describe('project map page, marking a station from its menu', () => {
  it('opens the menu of a station tapped, with its marks first, on its segment in the list, with its row highlighted', async () => {
    const user = userEvent.setup()
    await openMap(async () => saved())

    await tapStation(user, station30)

    const menu = screen.getByRole('menu', { name: 'Station 3.0' })
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Mark as open water',
      'Mark as end of line',
      'Mark as T',
      'Connect to…',
      'Open segment',
    ])
    expect(selector()).toHaveTextContent('Segment 3')
    expect(highlightedRows()).toEqual(['Station 3.0'])
  })

  it('saves a connected point’s marks as the item is chosen, drawing them at once at every station there, and then what is stored, in the same place', async () => {
    const user = userEvent.setup()
    const { apart } = connectedProjectMap()
    const openWater = { openWater: true, stationType: 'none' as const }
    const both = { openWater: true, stationType: 't' as const }
    // Station 1.1's own marks are none, and it is in open water only by station 2.0's.
    const before = withMarks(apart, { 111: openWater })
    before.groups[0].segments[0].stations[1].combinedMarks = openWater
    // Someone else has marked station 3.1 as a T since.
    const after = withMarks(apart, { 102: both, 111: both, 122: both })
    const held = heldResponse()
    const { fetch } = await openMap(() => held.response, after, before)
    const drawn = stations()
    expect(row('Station 1.1')).not.toHaveTextContent('Open water')

    await choose(user, station11, 'Mark as T')

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    const [[url, init]] = fetch.mock.calls.filter(
      ([, sent]) => sent?.method === 'PUT',
    )
    expect(url).toMatch(/\/api\/projects\/7\/point-marks$/)
    expect(JSON.parse(init?.body as string)).toEqual({
      stationId: 102,
      ...both,
    })
    expect(drawnWithT()).toBe(1)
    expect(row('Station 1.1')).toHaveTextContent('Open water')

    await held.land(saved())

    await waitFor(() => expect(drawnWithT()).toBe(2))
    expect(openWaterDiscs()).toHaveLength(2)
    expect(stations()).toEqual(drawn)
  })

  it.each([
    {
      case: 'the API refuses it',
      response: () =>
        jsonResponse(
          { errors: { stationId: ["That station isn't in this project."] } },
          400,
        ),
      message: "That station isn't in this project.",
    },
    {
      case: 'the API fails',
      response: () => new Response(null, { status: 500 }),
      message: "Unable to save the station's marks.",
    },
  ])(
    'says so when $case, and takes the mark back, until the message is closed',
    async ({ response, message }) => {
      const user = userEvent.setup()
      const held = heldResponse()
      await openMap(() => held.response)
      await choose(user, station12, 'Mark as open water')
      expect(openWaterDiscs()).toHaveLength(1)
      expect(row('Station 1.2')).toHaveTextContent('Open water')

      await held.land(response())

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(openWaterDiscs()).toHaveLength(0)
      expect(row('Station 1.2')).not.toHaveTextContent('Open water')
      await user.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByText(message)).toBeNull()
    },
  )

  it('takes back only the change that fails, when another was made while it was being saved', async () => {
    const user = userEvent.setup()
    const { apart } = connectedProjectMap()
    const t = { openWater: false, stationType: 't' as const }
    const held = heldResponse()
    await openMap(
      async ({ stationId }) => (stationId === 103 ? held.response : saved()),
      withMarks(apart, { 121: t }),
    )
    await choose(user, station12, 'Mark as open water')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await choose(user, station30, 'Mark as T')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect([openWaterDiscs().length, drawnWithT()]).toEqual([1, 1])

    await held.land(new Response(null, { status: 500 }))

    expect(
      await screen.findByText("Unable to save the station's marks."),
    ).toBeInTheDocument()
    expect([openWaterDiscs().length, drawnWithT()]).toEqual([0, 1])
  })

  it.each([
    { first: 'fails', status: 500, openWater: false },
    { first: 'is stored', status: 204, openWater: true },
  ])(
    'sends a second change to a point only once the first has ended, with the first’s mark only if it $first',
    async ({ status, openWater }) => {
      const user = userEvent.setup()
      const held = heldResponse()
      const after = withMarks(connectedProjectMap().apart, {
        103: { openWater, stationType: 't' },
      })
      const sent: unknown[] = []
      await openMap((marks) => {
        sent.push(marks)
        return sent.length === 1 ? held.response : Promise.resolve(saved())
      }, after)
      await choose(user, station12, 'Mark as open water')
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
      await choose(user, station12, 'Mark as T')
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
      expect([openWaterDiscs().length, drawnWithT()]).toEqual([1, 1])
      expect(sent).toHaveLength(1)

      await held.land(new Response(null, { status }))

      await waitFor(() => expect(sent).toHaveLength(2))
      expect(sent[1]).toEqual({ stationId: 103, openWater, stationType: 't' })
      expect([openWaterDiscs().length, drawnWithT()]).toEqual([
        openWater ? 1 : 0,
        1,
      ])
      expect(
        screen.queryAllByText("Unable to save the station's marks."),
      ).toHaveLength(openWater ? 0 : 1)
    },
  )

  it('draws a mark that was stored though the request for it failed', async () => {
    const user = userEvent.setup()
    const after = withMarks(connectedProjectMap().apart, {
      103: { openWater: true, stationType: 'none' },
    })
    await openMap(unreachable, after)

    await choose(user, station12, 'Mark as open water')

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
    await waitFor(() => expect(openWaterDiscs()).toHaveLength(1))
  })

  it.each([
    { save: 'was stored', status: 204, says: '' },
    {
      save: 'failed',
      status: 500,
      says: "Unable to save the station's marks. ",
    },
  ])(
    'says that the map couldn’t be read again after a change that $save, until it is read',
    async ({ status, says }) => {
      const user = userEvent.setup()
      let requests = 0
      await openProjectMap(async (_url, init) => {
        requests += 1
        return init?.method === 'PUT'
          ? new Response(null, { status: requests === 2 ? status : 204 })
          : requests === 3
            ? new Response(null, { status: 500 })
            : jsonResponse(connectedProjectMap().apart)
      })
      const message = `${says}The map couldn't be read again, so it may not show what is stored.`

      await choose(user, station12, 'Mark as open water')
      expect(await screen.findByText(message)).toBeInTheDocument()

      await choose(user, station12, 'Mark as T')
      await waitFor(() => expect(requests).toBe(5))
      expect(screen.queryByText(message)).toBeNull()
    },
  )

  it('opens no menu from a tap while connecting, and leaves the list on its segment', async () => {
    const user = userEvent.setup()
    await openMap(async () => saved())
    await choose(user, station12, 'Connect to…')

    // Station 2.1, whose group can't be picked, so connecting goes on.
    await tapStation(user, station21)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(selector()).toHaveTextContent('Segment 1')
  })
})
