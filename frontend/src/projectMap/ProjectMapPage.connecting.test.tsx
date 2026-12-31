import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { stationAt, stations } from '../segments/map/fixtures'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import {
  connectedProjectMap,
  station12,
  station21,
  station30,
} from './fixtures'
import {
  choose,
  connectRequests,
  drawing,
  openProjectMap,
  pressStation,
  signedInForEachTest,
  spotLabels,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// Opens project 7's project map, before segment 3 is connected, with the API answering a request to connect with
// connect, and a second load of the project map with the map once it is connected.
async function openConnectedMap(
  connect: () => Promise<Response> = async () =>
    jsonResponse({ id: 502, stationId: 103, otherStationId: 121 }, 201),
) {
  const { apart, connected } = connectedProjectMap()
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'POST') {
      return connect()
    }
    loads += 1
    return jsonResponse(loads === 1 ? apart : connected)
  })
}

function dimmedSegments() {
  return within(drawing()).queryAllByTestId('project-map-dimmed-segment')
}

describe('project map page, connecting', () => {
  it('draws a connected spot as one station labelled with both, whose menu is reached by keyboard', async () => {
    const user = userEvent.setup()
    await openConnectedMap()

    expect(spotLabels()).toEqual(['1.1 / 2.0'])
    screen.getByRole('button', { name: 'Station 1.1 / 2.0' }).focus()
    await user.keyboard('{Enter}')

    expect(
      screen.getByRole('menu', { name: 'Station 1.1 / 2.0' }),
    ).toBeInTheDocument()
  })

  it('asks for the other station, dimming the first station’s group, whose stations do nothing when pressed', async () => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()

    await choose(user, station12, 'Connect to…')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
    const dimmed = dimmedSegments()
    expect(dimmed).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Station 2.1' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await pressStation(user, station21)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(connectRequests(fetch)).toHaveLength(0)
  })

  it.each([
    {
      way: 'Cancel',
      end: (user: UserEvent) =>
        user.click(screen.getByRole('button', { name: 'Cancel' })),
    },
    {
      way: 'Escape',
      end: (user: UserEvent) => user.keyboard('{Escape}'),
    },
  ])('backs out with $way, sending nothing', async ({ end }) => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()
    await choose(user, station12, 'Connect to…')

    await end(user)

    expect(screen.queryByRole('status')).toBeNull()
    expect(dimmedSegments()).toHaveLength(0)
    await pressStation(user, station30)
    expect(
      screen.getByRole('menu', { name: 'Station 3.0' }),
    ).toBeInTheDocument()
    expect(connectRequests(fetch)).toHaveLength(0)
  })

  it('connects the station pressed next, moving its segment to meet the first, which stays where it is', async () => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()
    const first = stationAt(station12)
    expect(stations()).toHaveLength(6)
    await choose(user, station12, 'Connect to…')

    await pressStation(user, station30)

    await waitFor(() => {
      expect(spotLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
    })
    const [[url, init]] = connectRequests(fetch)
    expect(url).toMatch(/\/api\/projects\/7\/connections$/)
    expect(JSON.parse(init?.body as string)).toEqual({
      stationId: 103,
      otherStationId: 121,
    })
    expect(screen.queryByRole('status')).toBeNull()
    // Station 3.0 is now at station 1.2's spot, which is drawn once.
    expect(stations()).toHaveLength(5)
    expect(stationAt(station12).clientX).toBeCloseTo(first.clientX)
    expect(stationAt(station12).clientY).toBeCloseTo(first.clientY)
  })

  it.each([
    {
      case: 'the API refuses it',
      response: async () =>
        jsonResponse(
          {
            errors: {
              otherStationId: ['These stations are already connected.'],
            },
          },
          400,
        ),
      message: 'These stations are already connected.',
    },
    {
      case: 'the API fails',
      response: async () => new Response(null, { status: 500 }),
      message: 'Unable to connect the stations.',
    },
    {
      case: "the API can't be reached",
      response: unreachable,
      message: unreachableMessage,
    },
  ])(
    'says what went wrong when $case, and ends connecting',
    async ({ response, message }) => {
      const user = userEvent.setup()
      await openConnectedMap(response)
      await choose(user, station12, 'Connect to…')

      await pressStation(user, station30)

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(screen.queryByRole('status')).toBeNull()
      expect(spotLabels()).toEqual(['1.1 / 2.0'])
    },
  )
})
