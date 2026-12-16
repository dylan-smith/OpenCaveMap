import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import { mockApi, wideScreen } from '../fixtures'
import { highlighted, mapDrawing, shotMiddle, stationAt } from '../map/fixtures'
import { highlightedRows, row } from './fixtures'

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

// Saved segment 3, with stations 3.0 to 3.2 joined by shots 3.1 and 3.2, opens in map mode on a wide screen.
async function openInMapMode() {
  wideScreen()
  mockApi()
  renderAt('/projects/7/segments/12')
  await screen.findByRole('heading', { name: 'Segment 3' })
}

describe('hover highlighting in map mode', () => {
  it('highlights the dense list’s row of the station or shot the pointer is over on the segment map', async () => {
    const user = userEvent.setup()
    await openInMapMode()
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(2) })
    expect(highlightedRows()).toEqual(['Station 3.2'])
    expect(highlighted(3)).toEqual({ stations: [2], shots: [], shotEnds: 0 })

    await user.pointer({ target: drawing, coords: shotMiddle(0) })
    expect(highlightedRows()).toEqual(['Shot 3.1'])

    await user.unhover(drawing)
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  it('shows the label and readings of the station the pointer is over on the segment map, until it leaves', async () => {
    const user = userEvent.setup()
    await openInMapMode()
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(1) })
    expect(screen.getByText('Station 3.1 · 12.35 m')).toBeVisible()

    await user.unhover(drawing)
    await waitFor(() =>
      expect(screen.queryByText('Station 3.1 · 12.35 m')).toBeNull(),
    )
  })

  it('highlights on the segment map the station or shot of the dense list’s row the pointer is over', async () => {
    const user = userEvent.setup()
    await openInMapMode()

    await user.hover(row('Shot 3.2'))
    expect(highlightedRows()).toEqual(['Shot 3.2'])
    expect(highlighted(3)).toEqual({ stations: [], shots: [1], shotEnds: 2 })
    // The tooltip is the segment map's alone: the row is under the pointer already.
    expect(
      screen.queryByText('Shot 3.2 · Jump shot · 8.13 m · 359.5°'),
    ).toBeNull()

    await user.hover(row('Station 3.1'))
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(highlighted(3)).toEqual({ stations: [1], shots: [], shotEnds: 0 })

    await user.unhover(row('Station 3.1'))
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  // The switch takes away what the pointer was over before it can report leaving, so the switch itself ends the hover.
  it('ends the hover on switching to map mode by a click on a station of the small segment map', async () => {
    const user = userEvent.setup()
    await openInMapMode()
    await user.click(screen.getByRole('group', { name: 'Edit readings' }))
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(1) })
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(screen.getByText('Station 3.1 · 12.35 m')).toBeVisible()
    await user.pointer({
      keys: '[MouseLeft]',
      target: drawing,
      coords: stationAt(1),
    })

    expect(screen.getByRole('table', { name: 'Readings' })).toBeInTheDocument()
    expect(screen.queryByText('Station 3.1 · 12.35 m')).toBeNull()
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  it('ends the hover on switching to edit mode by a click on a dense list’s row', async () => {
    const user = userEvent.setup()
    await openInMapMode()

    await user.hover(row('Station 3.1'))
    await user.click(row('Station 3.1'))

    // The click lands on the row's reading, so the row is highlighted as the focused one until focus leaves it.
    expect(highlightedRows()).toEqual(['Station 3.1'])
    await user.click(screen.getByLabelText('Name'))
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })
})
