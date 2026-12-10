import { act, screen } from '@testing-library/react'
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

  it('highlights on the segment map the station or shot of the dense list’s row the pointer is over', async () => {
    const user = userEvent.setup()
    await openInMapMode()

    await user.hover(row('Shot 3.2'))
    expect(highlightedRows()).toEqual(['Shot 3.2'])
    expect(highlighted(3)).toEqual({ stations: [], shots: [1], shotEnds: 2 })

    await user.hover(row('Station 3.1'))
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(highlighted(3)).toEqual({ stations: [1], shots: [], shotEnds: 0 })

    await user.unhover(row('Station 3.1'))
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  it('highlights nothing on the segment map for a dense list’s row whose station can’t be placed', async () => {
    const user = userEvent.setup()
    await openInMapMode()
    await user.click(screen.getByRole('group', { name: 'Edit readings' }))
    await user.clear(screen.getByLabelText('Shot 3.1 azimuth (°)'))
    await user.click(
      screen.getByRole('button', { name: 'Enlarge segment map' }),
    )

    await user.hover(row('Station 3.2'))
    expect(highlightedRows()).toEqual(['Station 3.2'])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })
})
