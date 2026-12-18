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
  segmentInOpenWater,
  wouldPrompt,
} from '../fixtures'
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

// The chips beside a station's label, in order.
function chips(label: string) {
  return within(row(label))
    .queryAllByText(/^(Open water|End of line)$/)
    .map((chip) => chip.textContent)
}

// The items of a station's menu, which its ellipsis button opens, in order. Escape closes it again.
async function menuItems(label: string) {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: `${label} actions` }))
  const items = within(screen.getByRole('menu', { name: `${label} actions` }))
    .getAllByRole('menuitem')
    .map((item) => item.textContent)
  await user.keyboard('{Escape}')
  return items
}

describe('marking a station as an end of line from its row in edit mode', () => {
  // Where the item sits in the menu is in SegmentEntryPage.stations.test.tsx, with the menu's other items.
  it('marks a station from its row’s menu, showing its chip and the item to unmark it at once, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()

    await chooseRowAction('Station 3.2', 'Mark as end of line')

    expect(chips('Station 3.2')).toEqual(['End of line'])
    expect(chips('Station 3.1')).toEqual([])
    expect(await menuItems('Station 3.2')).toContain('Unmark as end of line')
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, stationType: 'none' },
        { id: 102, stationType: 'none' },
        { id: 103, stationType: 'endOfLine' },
      ],
    })
  })

  it('shows a saved station in open water and an end of line with both chips, open water first, and unmarks the end of line alone', async () => {
    const segment = segmentInOpenWater()
    mockApi({
      saved: {
        ...segment,
        stations: segment.stations.map((station, index) => ({
          ...station,
          stationType: index === 1 ? 'endOfLine' : 'none',
        })),
      },
    })
    await openSavedSegment()
    expect(chips('Station 3.1')).toEqual(['Open water', 'End of line'])

    await chooseRowAction('Station 3.1', 'Unmark as end of line')

    expect(chips('Station 3.1')).toEqual(['Open water'])
    expect(wouldPrompt()).toBe(true)
  })
})
