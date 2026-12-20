import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { stationAt } from '../segments/map/fixtures'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { connectedProjectMap, drawing, openProjectMap } from './fixtures'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

// The stations are drawn in segment order: 1.0, 1.1, 1.2, 2.0, 2.1, 3.0 and 3.1, where 1.1 and 2.0 are one point, and
// 1.2 and 3.0 another.
const station11 = 1
const station12 = 2
const station30 = 5

// Opens project 7's project map with segment 3 connected at station 1.2, with the API answering a request to remove a
// connection with remove, and a second load of the project map with the map once that connection is gone.
async function openMapWithSegment3Connected(
  remove: () => Promise<Response> = async () =>
    new Response(null, { status: 204 }),
) {
  const { apart, connected } = connectedProjectMap()
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'DELETE') {
      return remove()
    }
    loads += 1
    return jsonResponse(loads === 1 ? connected : apart)
  })
}

async function pressStation(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
) {
  await user.pointer({
    keys: '[MouseLeft]',
    target: drawing(),
    coords: stationAt(index),
  })
}

// Chooses the item named in the menu of the station at index.
async function choose(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
  item: string,
) {
  await pressStation(user, index)
  await user.click(screen.getByRole('menuitem', { name: item }))
}

// Chooses "Remove connection to 3.0" in the menu of the point where 1.2 and 3.0 meet.
async function removeConnectionTo30(user: ReturnType<typeof userEvent.setup>) {
  await choose(user, station12, 'Remove connection to 3.0')
}

function pointLabels() {
  return screen
    .queryAllByTestId('project-map-point-label')
    .map((label) => label.textContent)
}

describe('project map page, removing a connection', () => {
  it('removes the connection chosen, drawing its segments apart, with the point’s first station where it was', async () => {
    const user = userEvent.setup()
    const { fetch } = await openMapWithSegment3Connected()
    const first = stationAt(station12)

    await removeConnectionTo30(user)

    await waitFor(() => {
      expect(pointLabels()).toEqual(['1.1 / 2.0'])
    })
    const removals = fetch.mock.calls.filter(
      ([, init]) => init?.method === 'DELETE',
    )
    expect(removals.map(([url]) => url)).toEqual([
      expect.stringMatching(/\/api\/projects\/7\/connections\/502$/),
    ])
    expect(screen.queryByRole('menu')).toBeNull()
    expect(stationAt(station12).clientX).toBeCloseTo(first.clientX)
    expect(stationAt(station12).clientY).toBeCloseTo(first.clientY)
    const apart = stationAt(station30)
    expect(
      Math.hypot(apart.clientX - first.clientX, apart.clientY - first.clientY),
    ).toBeGreaterThan(1)
  })

  it.each([
    {
      case: 'the API fails',
      response: async () => new Response(null, { status: 500 }),
      message: 'Unable to remove the connection.',
    },
    {
      case: "the API can't be reached",
      response: unreachable,
      message: unreachableMessage,
    },
  ])(
    'says so when $case, and keeps the connection drawn',
    async ({ response, message }) => {
      const user = userEvent.setup()
      await openMapWithSegment3Connected(response)

      await removeConnectionTo30(user)

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(pointLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
    },
  )

  it('clears what went wrong once the project map is next read', async () => {
    const user = userEvent.setup()
    let removals = 0
    await openMapWithSegment3Connected(async () => {
      removals += 1
      return new Response(null, { status: removals === 1 ? 500 : 204 })
    })
    await removeConnectionTo30(user)
    await screen.findByText('Unable to remove the connection.')

    await removeConnectionTo30(user)

    await waitFor(() => {
      expect(pointLabels()).toEqual(['1.1 / 2.0'])
    })
    expect(screen.queryByText('Unable to remove the connection.')).toBeNull()
  })

  it('shows only the latest read of the project map, when one made after connecting lands after one made after removing', async () => {
    const user = userEvent.setup()
    const { apart, connected } = connectedProjectMap()
    // Every segment a group of its own, once segment 2's connection is removed as well.
    const separate = {
      groups: apart.groups.flatMap(({ segments }) =>
        segments.map((segment) => ({ segments: [segment] })),
      ),
      connections: [],
    }
    let landConnected = () => {}
    const heldConnected = new Promise<Response>((resolve) => {
      landConnected = () => resolve(jsonResponse(connected))
    })
    let loads = 0
    await openProjectMap(async (_url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse(
          { id: 502, stationId: 103, otherStationId: 121 },
          201,
        )
      }
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      loads += 1
      return loads === 1
        ? jsonResponse(apart)
        : loads === 2
          ? heldConnected
          : jsonResponse(separate)
    })
    // Segment 3 is connected at 1.2, and the read after it is held.
    await choose(user, station12, 'Connect to…')
    await pressStation(user, station30)
    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull()
    })

    await choose(user, station11, 'Remove connection to 2.0')
    await waitFor(() => {
      expect(pointLabels()).toEqual([])
    })
    await act(async () => {
      landConnected()
      await heldConnected
    })

    expect(pointLabels()).toEqual([])
  })
})
