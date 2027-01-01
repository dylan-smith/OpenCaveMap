import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { jsonResponse } from '../test/mockFetch'
import { connectedProjectMap, station12, station30 } from './fixtures'
import {
  choose,
  connectRequests,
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

// Opens imperial project 7's project map, before segment 3 is connected, with station 3.0 1.4 m deeper than station
// 1.2. The API answers a second load of the project map with the map once segment 3 is connected.
async function openMap() {
  const { apart, connected } = connectedProjectMap()
  apart.unitSystem = 'imperial'
  connected.unitSystem = 'imperial'
  apart.groups[1].segments[0].stations[0].depth = 11.4
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'POST') {
      return jsonResponse({ id: 502, stationId: 103, otherStationId: 121 }, 201)
    }
    loads += 1
    return jsonResponse(loads === 1 ? apart : connected)
  })
}

// Chooses "Connect to…" on station 1.2, then presses station 3.0.
async function connect12To30(user: UserEvent) {
  await choose(user, station12, 'Connect to…')
  await pressStation(user, station30)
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
      expect(spotLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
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
      end: (user: UserEvent) =>
        user.click(screen.getByRole('button', { name: 'Cancel' })),
    },
    {
      way: 'Escape',
      end: (user: UserEvent) => user.keyboard('{Escape}'),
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
      expect(spotLabels()).toEqual(['1.1 / 2.0'])
      expect(connectRequests(fetch)).toHaveLength(0)
    },
  )
})
