import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  inMapMode,
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import { draggableDrawing, mapDrawing, stationAt } from '../map/fixtures'
import { row } from './fixtures'

vi.mock('../../telemetry', () => ({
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

// Saved segment 3, with station 3.1 an end of line.
function segmentAtEndOfLine() {
  const segment = savedSegment()
  return {
    ...segment,
    stations: segment.stations.map((station, index) => ({
      ...station,
      endOfLine: index === 1,
    })),
  }
}

// The wording of each item an open menu holds, in order.
const menuItems = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent)

const stationMenu = () => screen.getByRole('menu', { name: 'Station 3.1' })

async function clickOn(at: { clientX: number; clientY: number }) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: mapDrawing(3), coords: at })
}

describe('marking a station as an end of line from the segment map in map mode', () => {
  it('offers it under open water on a clicked station, marks it in the dense list at once, keeps open water beside it, and saves both', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    wideScreen()
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()

    await clickOn(stationAt(1))
    expect(menuItems(stationMenu())).toEqual([
      'Mark as open water',
      'Mark as end of line',
    ])
    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Mark as end of line',
      }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(row('Station 3.1')).toHaveTextContent('End of line')
    expect(row('Station 3.0')).not.toHaveTextContent('End of line')
    expect(wouldPrompt()).toBe(true)
    await clickOn(stationAt(1))
    expect(menuItems(stationMenu())).toEqual([
      'Mark as open water',
      'Unmark as end of line',
    ])
    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Mark as open water',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    expect(row('Station 3.1')).toHaveTextContent('Open water End of line')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, openWater: false, endOfLine: false },
        { id: 102, openWater: true, endOfLine: true },
        { id: 103, openWater: false, endOfLine: false },
      ],
    })
  })

  it('offers to unmark a tapped end of line, and removes its mark', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi({ saved: segmentAtEndOfLine() })
    await openSavedSegment()
    expect(row('Station 3.1')).toHaveTextContent('End of line')

    // A finger, which pans the segment map as it moves, held still: a tap.
    await user.pointer({
      keys: '[TouchA]',
      target: draggableDrawing(3),
      coords: stationAt(1),
    })
    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Unmark as end of line',
      }),
    )

    expect(row('Station 3.1')).not.toHaveTextContent('End of line')
    expect(inMapMode()).toBe(true)
  })
})
