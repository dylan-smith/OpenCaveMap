import { act, screen, waitFor, within } from '@testing-library/react'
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

// The stations are drawn in segment order: 1.0, 1.1, 1.2, 2.0, 2.1, 3.0 and 3.1, where 1.1 and 2.0 are one point.
const station12 = 2
const station30 = 5

// Opens imperial project 7's project map, before segment 3 is connected, with station 3.0 1.4 m deeper than station
// 1.2. The API answers a request for the project with project, and a second load of the project map with the map once
// segment 3 is connected.
async function openMap(
  project: () => Promise<Response> = async () =>
    jsonResponse({ id: 7, name: 'Crystal Cave', unitSystem: 'imperial' }),
) {
  const { apart, connected } = connectedProjectMap()
  apart.groups[1].segments[0].stations[0].depth = 11.4
  let loads = 0
  return openProjectMap(async (url, init) => {
    if (init?.method === 'POST') {
      return jsonResponse({ id: 502, stationId: 103, otherStationId: 121 }, 201)
    }
    if (url.endsWith('/api/projects/7')) {
      return project()
    }
    loads += 1
    return jsonResponse(loads === 1 ? apart : connected)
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

// Chooses "Connect to…" on station 1.2, then presses station 3.0.
async function connect12To30(user: ReturnType<typeof userEvent.setup>) {
  await pressStation(user, station12)
  await user.click(screen.getByRole('menuitem', { name: 'Connect to…' }))
  await pressStation(user, station30)
}

function connectRequests(
  fetch: Awaited<ReturnType<typeof openProjectMap>>['fetch'],
) {
  return fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
}

function pointLabels() {
  return screen
    .queryAllByTestId('project-map-point-label')
    .map((label) => label.textContent)
}

describe('project map page, stations whose depths differ', () => {
  it('asks first, in the project’s unit system, and connects them when the surveyor continues, leaving no mark', async () => {
    const user = userEvent.setup()
    const { fetch } = await openMap()

    await connect12To30(user)

    const dialog = await screen.findByRole('dialog', {
      name: 'Connect these stations?',
    })
    expect(dialog).toHaveAccessibleDescription(
      "These stations' depths differ by 4.6 ft.",
    )
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(connectRequests(fetch)).toHaveLength(0)

    await user.click(
      within(dialog).getByRole('button', { name: 'Connect anyway' }),
    )

    await waitFor(() => {
      expect(pointLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
    })
    expect(connectRequests(fetch)).toHaveLength(1)
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(screen.queryByText(/differ/)).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each([
    {
      way: 'Cancel',
      end: (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Cancel' })),
    },
    {
      way: 'Escape',
      end: (user: ReturnType<typeof userEvent.setup>) =>
        user.keyboard('{Escape}'),
    },
  ])(
    'backs out with $way, sending nothing and ending connecting',
    async ({ end }) => {
      const user = userEvent.setup()
      const { fetch } = await openMap()
      await connect12To30(user)
      await screen.findByRole('dialog')

      await end(user)

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull()
      })
      expect(screen.queryByRole('status')).toBeNull()
      expect(pointLabels()).toEqual(['1.1 / 2.0'])
      expect(connectRequests(fetch)).toHaveLength(0)
    },
  )

  it('drops the question of a connection backed out of while the project was loading, after connecting starts again', async () => {
    const user = userEvent.setup()
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const { fetch } = await openMap(async () => {
      await held
      return jsonResponse({ id: 7, name: 'Crystal Cave', unitSystem: 'metric' })
    })
    await connect12To30(user)
    await user.keyboard('{Escape}')
    await pressStation(user, station12)
    await user.click(screen.getByRole('menuitem', { name: 'Connect to…' }))

    await act(async () => {
      release()
      await held
    })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Press the station that 1.2 connects to.',
    )
    expect(connectRequests(fetch)).toHaveLength(0)
  })

  it("says what went wrong when the project can't be loaded for the question, sending nothing", async () => {
    const user = userEvent.setup()
    const { fetch } = await openMap(unreachable)

    await connect12To30(user)

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(connectRequests(fetch)).toHaveLength(0)
  })
})
