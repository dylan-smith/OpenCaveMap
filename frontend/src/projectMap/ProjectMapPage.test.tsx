import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { expectDenseLines, wideScreen } from '../segments/fixtures'
import {
  arrows,
  openWaterDiscs,
  spacing,
  stationAt,
  stations,
  unsurveyedLines,
  zoomInButton,
} from '../segments/map/fixtures'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { connectedProjectMap, projectMap, station11 } from './fixtures'
import {
  drawing,
  openProjectMap,
  pressStation,
  signedInForEachTest,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

describe('project map page', () => {
  it('draws every segment apart from the others, each with its marks, under a heading and a link back to the project', async () => {
    const { fetch } = await openProjectMap(async () =>
      jsonResponse(projectMap()),
    )

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/projects\/7\/map$/),
      expect.anything(),
    )
    expect(
      screen.getByRole('heading', { name: 'Project map' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '← Back to project' }),
    ).toHaveAttribute('href', '/projects/7')
    const map = within(drawing())
    expect(map.getAllByTestId('segment-map-station')).toHaveLength(5)
    expect(map.getAllByTestId('segment-map-shot')).toHaveLength(3)
    // Segment 1's jump shot is dashed and its permanent shot isn't, and segment 3 ends at an end of line.
    const dashed = map
      .getAllByTestId('segment-map-shot')
      .map((shot) => shot.hasAttribute('stroke-dasharray'))
    expect(dashed).toEqual([false, true, false])
    expect(map.getAllByTestId('segment-map-station')[4]).toHaveAttribute(
      'data-end-of-line',
    )
    expect(openWaterDiscs()).toHaveLength(1)
    expect(
      map
        .getAllByTestId('segment-map-station-label')
        .map((label) => label.textContent),
    ).toEqual(['T'])
    expect(arrows()).toHaveLength(1)
    expect(unsurveyedLines()).toHaveLength(1)
    // Segment 3 is east of all of segment 1, north up: its line heads south.
    const [a, b, c, d, e] = stations()
    expect(Math.min(d.clientX, e.clientX)).toBeGreaterThan(
      Math.max(a.clientX, b.clientX, c.clientX),
    )
    expect(e.clientY).toBeGreaterThan(d.clientY)
    expect(c.clientY).toBeLessThan(b.clientY)
  })

  it('draws a connected point whose stations disagree once, with its combined marks, while the list and the tooltip give each station its own', async () => {
    const user = userEvent.setup()
    // Station 1.1 is an end of line, and station 2.0 a T in open water.
    const map = connectedProjectMap().apart
    const [first, second] = map.groups[0].segments
    const combinedMarks = { openWater: true, stationType: 't' as const }
    first.stations[1] = {
      ...first.stations[1],
      stationType: 'endOfLine',
      combinedMarks,
    }
    second.stations[0] = {
      ...second.stations[0],
      ...combinedMarks,
      combinedMarks,
    }
    await openProjectMap(async () => jsonResponse(map))

    // Seven stations, two of them at one point.
    expect(stations()).toHaveLength(6)
    expect(openWaterDiscs()).toEqual([stationAt(station11)])
    expect(
      screen
        .getAllByTestId('segment-map-station-label')
        .map((label) => label.textContent),
    ).toEqual(['T'])
    expect(
      screen
        .getAllByTestId('segment-map-station')
        .filter((station) => station.hasAttribute('data-end-of-line')),
    ).toEqual([])
    expectDenseLines([
      ['Station 1.0', '10 m', '', ''],
      ['Shot 1.1', '10 m', '90°', ''],
      ['Station 1.1', '10 m', '', 'End of line'],
      ['Shot 1.2', '10 m', '90°', ''],
      ['Station 1.2', '10 m', '', ''],
    ])

    await user.pointer({ target: drawing(), coords: stationAt(station11) })

    // A T has no words of its own in a tooltip, as on a segment map.
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toBe(
      'Station 1.1 · End of line · 10 m\nStation 2.0 · Open water · 10 m',
    )
  })

  it('draws the one segment of a project with only one', async () => {
    const [onlyGroup] = projectMap().groups
    await openProjectMap(async () =>
      jsonResponse({ ...projectMap(), groups: [onlyGroup] }),
    )

    const map = within(drawing())
    expect(map.getAllByTestId('segment-map-station')).toHaveLength(3)
    expect(map.getAllByTestId('segment-map-shot')).toHaveLength(2)
  })

  it('says there is nothing to draw yet for a project with no segments', async () => {
    await openProjectMap(async () =>
      jsonResponse({ ...projectMap(), groups: [] }),
    )

    expect(
      screen.getByText(/There's nothing to draw yet\./),
    ).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Project map' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Segment' })).toBeNull()
    expect(screen.queryByRole('table', { name: 'Readings' })).toBeNull()
  })

  it('zooms in with its button, spreading the stations 1.5 times', async () => {
    const user = userEvent.setup()
    // A system that asks for reduced motion, so the zoom lands at once.
    wideScreen()
    await openProjectMap(async () => jsonResponse(projectMap()))
    const fitted = spacing()

    await user.click(zoomInButton())

    expect(spacing()).toBeCloseTo(fitted * 1.5)
  })

  it('opens the menu of the station clicked, whose "Open segment" goes to that segment', async () => {
    const user = userEvent.setup()
    await openProjectMap(async () => jsonResponse(projectMap()))

    await pressStation(user, 4)

    const menu = screen.getByRole('menu', { name: 'Station 3.1' })
    expect(
      within(menu).getByRole('menuitem', { name: 'Open segment' }),
    ).toHaveAttribute('href', '/projects/7/segments/12')
  })

  it.each([
    {
      case: 'the API fails',
      response: async () => new Response(null, { status: 500 }),
      message: 'Unable to load the project map.',
    },
    {
      case: "the API can't be reached",
      response: unreachable,
      message: unreachableMessage,
    },
    {
      case: "the project isn't the user's",
      response: async () => new Response(null, { status: 404 }),
      message: "That project doesn't exist. It may have been deleted.",
    },
  ])('says what went wrong when $case', async ({ response, message }) => {
    await openProjectMap(response)

    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Project map' })).toBeNull()
  })
})
