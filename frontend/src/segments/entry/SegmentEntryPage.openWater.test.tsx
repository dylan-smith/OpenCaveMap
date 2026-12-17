import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  chooseRowAction,
  denseList,
  inEditMode,
  inMapMode,
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import { openWaterDiscs, stationAt } from '../map/fixtures'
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

// Saved segment 3, with station 3.1 in open water.
function segmentInOpenWater() {
  const segment = savedSegment()
  return {
    ...segment,
    stations: segment.stations.map((station, index) => ({
      ...station,
      openWater: index === 1,
    })),
  }
}

describe('marking a station as in open water from its row in edit mode', () => {
  it('marks a station from its row’s menu, showing its chip and its disc at once, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()
    expect(openWaterDiscs()).toEqual([])

    await chooseRowAction('Station 3.1', 'Mark as open water')

    expect(within(row('Station 3.1')).getByText('Open water')).toBeVisible()
    expect(within(row('Station 3.0')).queryByText('Open water')).toBeNull()
    expect(openWaterDiscs()).toEqual([stationAt(1)])
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, openWater: false },
        { id: 102, openWater: true },
        { id: 103, openWater: false },
      ],
    })
  })

  it('draws a saved mark in map mode, and unmarks it from its row’s menu in edit mode, removing its chip and disc', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi({ saved: segmentInOpenWater() })
    await openSavedSegment()
    expect(inMapMode()).toBe(true)
    expect(openWaterDiscs()).toEqual([stationAt(1)])

    await user.click(denseList())
    await waitFor(() => expect(inEditMode()).toBe(true))
    expect(within(row('Station 3.1')).getByText('Open water')).toBeVisible()
    await chooseRowAction('Station 3.1', 'Unmark as open water')

    expect(within(row('Station 3.1')).queryByText('Open water')).toBeNull()
    expect(openWaterDiscs()).toEqual([])
  })
})
