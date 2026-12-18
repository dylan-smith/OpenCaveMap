import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  chooseRowAction,
  mockApi,
  openSavedSegment,
  savedSegment,
  wouldPrompt,
} from '../fixtures'
import { stationAt, tLabels } from '../map/fixtures'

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

// The items of a station's menu that mark it, which its ellipsis button opens, in order. Escape closes it again.
async function markItems(label: string) {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: `${label} actions` }))
  const items = within(screen.getByRole('menu', { name: `${label} actions` }))
    .getAllByRole('menuitem')
    .map((item) => item.textContent)
    .filter((text) => /mark as/i.test(text ?? ''))
  await user.keyboard('{Escape}')
  return items
}

// How far the "T" is drawn from a station, in the drawing's units.
function tAwayFrom(station: number) {
  const [label] = tLabels()
  const at = stationAt(station)
  return Math.hypot(label.clientX - at.clientX, label.clientY - at.clientY)
}

describe('marking a station as a T from its row in edit mode', () => {
  // Where the items sit in the menu is in SegmentEntryPage.stations.test.tsx, with the menu's other items.
  it('marks a station from its row’s menu, drawing its "T" beside it on the segment map and offering to unmark it at once, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()
    expect(tLabels()).toEqual([])

    await chooseRowAction('Station 3.2', 'Mark as T')

    expect(tLabels()).toHaveLength(1)
    expect(tAwayFrom(2)).toBeLessThan(20)
    expect(await markItems('Station 3.2')).toEqual([
      'Mark as open water',
      'Mark as end of line',
      'Unmark as T',
    ])
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, stationType: 'none' },
        { id: 102, stationType: 'none' },
        { id: 103, stationType: 't' },
      ],
    })
  })

  it('switches a saved T to an end of line and back in one step each, and unmarks it, saving it as neither', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    const segment = savedSegment()
    mockApi({
      saved: {
        ...segment,
        stations: segment.stations.map((station, index) => ({
          ...station,
          stationType: index === 1 ? 't' : 'none',
        })),
      },
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()
    expect(tLabels()).toHaveLength(1)

    await chooseRowAction('Station 3.1', 'Mark as end of line')

    expect(tLabels()).toEqual([])
    expect(await markItems('Station 3.1')).toEqual([
      'Mark as open water',
      'Unmark as end of line',
      'Mark as T',
    ])

    await chooseRowAction('Station 3.1', 'Mark as T')

    expect(tLabels()).toHaveLength(1)
    expect(await markItems('Station 3.1')).toEqual([
      'Mark as open water',
      'Mark as end of line',
      'Unmark as T',
    ])

    await chooseRowAction('Station 3.1', 'Unmark as T')

    expect(tLabels()).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, stationType: 'none' },
        { id: 102, stationType: 'none' },
        { id: 103, stationType: 'none' },
      ],
    })
  })
})
