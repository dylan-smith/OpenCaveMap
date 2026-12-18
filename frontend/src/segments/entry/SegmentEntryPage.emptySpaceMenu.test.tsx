import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  inMapMode,
  mockApi,
  openNewSegment,
  openSavedSegment,
  smallMap,
  wideScreen,
} from '../fixtures'
import { draggableDrawing, moved, shotMiddle } from '../map/fixtures'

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

// The drawing's corner, beyond the margin it keeps around the stations, and so out of reach of them and the shots.
const emptySpace = { clientX: 1, clientY: 1 }

const addButton = () =>
  screen.getByRole('button', { name: 'Add unsurveyed line' })
const menuItem = () =>
  within(screen.getByRole('menu', { name: 'Segment map' })).getByRole(
    'menuitem',
    { name: 'Add unsurveyed line' },
  )
const guide = () => screen.queryByTestId('segment-map-placing-guide')

describe("the segment map's empty space menu in map mode", () => {
  it('opens on a click on empty space and starts placing an unsurveyed line as the button does', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const drawing = draggableDrawing(3)

    await user.pointer({
      keys: '[MouseLeft]',
      target: drawing,
      coords: emptySpace,
    })
    expect(menuItem()).toHaveFocus()
    await user.click(menuItem())

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(inMapMode()).toBe(true)
    expect(addButton()).toHaveAttribute('aria-pressed', 'true')
    await user.pointer({
      target: drawing,
      coords: moved(shotMiddle(1), 20, 0),
    })
    expect(guide()).not.toBeNull()
  })

  it('offers placing disabled while the segment map draws no shot', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()
    await user.click(smallMap())

    await user.pointer({
      keys: '[MouseLeft]',
      target: draggableDrawing(4),
      coords: emptySpace,
    })

    expect(menuItem()).toHaveAttribute('aria-disabled', 'true')
  })
})
