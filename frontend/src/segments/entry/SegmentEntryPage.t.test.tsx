import { act, screen } from '@testing-library/react'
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
import { stationLabels, stations } from '../map/fixtures'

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

// Which station the one label on the segment map is nearest, by its position along the segment.
function labelledStation() {
  const [label] = stationLabels()
  const away = stations().map(({ clientX, clientY }) =>
    Math.hypot(label.x - clientX, label.y - clientY),
  )
  return away.indexOf(Math.min(...away))
}

// The items' order in the menu is in stationMarks.test.ts and SegmentEntryPage.stations.test.tsx.
describe('marking a station as a T from its row in edit mode', () => {
  it('marks a station from its row’s menu, drawing its "T" beside it without moving the segment map, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()
    const drawn = stations()
    expect(stationLabels()).toEqual([])

    await chooseRowAction('Station 3.2', 'Mark as T')

    expect(stationLabels()).toHaveLength(1)
    expect(labelledStation()).toBe(2)
    expect(stations()).toEqual(drawn)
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
    expect(labelledStation()).toBe(1)

    await chooseRowAction('Station 3.1', 'Mark as end of line')
    expect(stationLabels()).toEqual([])

    await chooseRowAction('Station 3.1', 'Mark as T')
    expect(labelledStation()).toBe(1)

    await chooseRowAction('Station 3.1', 'Unmark as T')
    expect(stationLabels()).toEqual([])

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
