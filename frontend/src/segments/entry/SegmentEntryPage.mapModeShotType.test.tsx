import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import {
  inEditMode,
  inMapMode,
  mockApi,
  savedSegment,
  smallMap,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  draggableDrawing,
  mapDrawing,
  shotMiddle,
  stationAt,
} from '../map/fixtures'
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

// Saved segment 3, with stations 3.0 to 3.2 joined by shots 3.1, a permanent shot, and 3.2, a jump shot, opens in map
// mode on a wide screen, whose width this returns.
async function openInMapMode(api: Parameters<typeof mockApi>[0] = {}) {
  const width = wideScreen()
  mockApi(api)
  renderAt('/projects/7/segments/12')
  await screen.findByRole('heading', { name: 'Segment 3' })
  return width
}

// The segment map's shot lines. While a menu is open the rest of the screen is hidden from assistive technology, so
// they are found by test id.
const shotLines = () => screen.getAllByTestId('segment-map-shot')

async function clickOn(at: { clientX: number; clientY: number }) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: mapDrawing(3), coords: at })
}

describe('marking a shot’s type from the segment map in map mode', () => {
  it('opens a menu on a clicked shot, marks it as a jump shot, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    await openInMapMode({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(new Response(JSON.stringify(savedSegment())))
      },
    })
    expect(shotLines()[0]).not.toHaveAttribute('stroke-dasharray')
    expect(within(row('Shot 3.1')).queryByTestId('info-icon')).toBeNull()

    await clickOn(shotMiddle(0))

    const menu = screen.getByRole('menu', { name: 'Shot 3.1' })
    expect(
      within(menu)
        .getAllByRole('menuitemradio')
        .map((item) => [item.textContent, item.getAttribute('aria-checked')]),
    ).toEqual([
      ['Permanent', 'true'],
      ['Jump', 'false'],
    ])
    await user.click(within(menu).getByRole('menuitemradio', { name: 'Jump' }))

    expect(screen.queryByRole('menu')).toBeNull()
    expect(shotLines()[0]).toHaveAttribute('stroke-dasharray')
    expect(within(row('Shot 3.1')).getByTestId('info-icon')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      shots: [
        { id: 201, type: 'jump' },
        { id: 202, type: 'jump' },
      ],
    })
  })

  it('opens nothing on a click on a station', async () => {
    await openInMapMode()

    await clickOn(stationAt(1))

    expect(screen.queryByRole('menu')).toBeNull()
    expect(inMapMode()).toBe(true)
  })

  it('closes a menu opened with a tap on Escape, staying in map mode, and switches to edit mode on a second', async () => {
    const user = userEvent.setup()
    await openInMapMode()

    // A finger, which pans the segment map as it moves, held still: a tap.
    await user.pointer({
      keys: '[TouchA]',
      target: draggableDrawing(3),
      coords: shotMiddle(1),
    })

    expect(screen.getByRole('menu', { name: 'Shot 3.2' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(inMapMode()).toBe(true)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(inEditMode()).toBe(true))
  })

  it('keeps the shot highlighted and hides the tooltip while its menu is open', async () => {
    const user = userEvent.setup()
    await openInMapMode()
    const drawing = mapDrawing(3)
    await user.pointer({ target: drawing, coords: shotMiddle(1) })
    expect(
      screen.getByText('Shot 3.2 · Jump shot · 8.13 m · 359.5°'),
    ).toBeVisible()

    await clickOn(shotMiddle(1))
    // Pointing at a station, as the pointer might on its way to the menu, moves no highlight and shows no tooltip.
    await user.pointer({ target: drawing, coords: stationAt(0) })

    expect(highlightedRows()).toEqual(['Shot 3.2'])
    expect(shotLines()[1]).toHaveAttribute('data-highlighted')
    await waitFor(() =>
      expect(screen.queryByText(/^Station 3\.0 ·/)).toBeNull(),
    )

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await user.pointer({ target: drawing, coords: stationAt(1) })
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(screen.getByText('Station 3.1 · 12.35 m')).toBeVisible()
  })

  it('closes the menu when a narrowed screen drops to edit mode, and doesn’t open it again back in map mode', async () => {
    const user = userEvent.setup()
    const width = await openInMapMode()
    await clickOn(shotMiddle(1))
    expect(screen.getByRole('menu', { name: 'Shot 3.2' })).toBeInTheDocument()

    width.resize(1000)

    expect(inEditMode()).toBe(true)
    expect(screen.queryByRole('menu')).toBeNull()
    await user.pointer({ target: mapDrawing(3), coords: stationAt(1) })
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(screen.getByText('Station 3.1 · 12.35 m')).toBeVisible()

    width.resize(1280)
    await user.click(smallMap())
    await waitFor(() => expect(inMapMode()).toBe(true))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('leaves the segment unchanged when the shot’s own type is chosen', async () => {
    const user = userEvent.setup()
    await openInMapMode()

    await clickOn(shotMiddle(1))
    await user.click(screen.getByRole('menuitemradio', { name: 'Jump' }))

    expect(screen.queryByRole('menu')).toBeNull()
    expect(wouldPrompt()).toBe(false)
    await user.click(screen.getByRole('link', { name: '← Back to project' }))
    expect(
      await screen.findByRole('heading', { name: 'Crystal Cave' }),
    ).toBeInTheDocument()
  })
})
