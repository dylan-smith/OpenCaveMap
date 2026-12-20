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
const station12 = 2
const station30 = 5

// Opens project 7's project map with segment 3 connected at station 1.2, with the API answering a request to remove a
// connection with remove, and a second load of the project map with the map once that connection is gone.
async function openJoinedMap(
  remove: () => Promise<Response> = async () =>
    new Response(null, { status: 204 }),
) {
  const { apart, joined } = connectedProjectMap()
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'DELETE') {
      return remove()
    }
    loads += 1
    return jsonResponse(loads === 1 ? joined : apart)
  })
}

// Chooses "Remove connection to 3.0" in the menu of the point where 1.2 and 3.0 meet.
async function removeConnectionTo30(user: ReturnType<typeof userEvent.setup>) {
  await user.pointer({
    keys: '[MouseLeft]',
    target: drawing(),
    coords: stationAt(station12),
  })
  await user.click(
    screen.getByRole('menuitem', { name: 'Remove connection to 3.0' }),
  )
}

function pointLabels() {
  return screen
    .queryAllByTestId('project-map-point-label')
    .map((label) => label.textContent)
}

describe('project map page, removing a connection', () => {
  it('removes the connection chosen, drawing its segments apart, with the point’s first station where it was', async () => {
    const user = userEvent.setup()
    const { fetch } = await openJoinedMap()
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
      await openJoinedMap(response)

      await removeConnectionTo30(user)

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(pointLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
    },
  )
})
