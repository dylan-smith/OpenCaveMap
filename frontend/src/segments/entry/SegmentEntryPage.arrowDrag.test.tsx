import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  segmentWithArrow,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  alongShot,
  arrowAt,
  draggableDrawing,
  moved,
  pointerOn,
  shifted,
  shotMiddle,
  spacing,
  stations,
  zoomInButton,
} from '../map/fixtures'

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

// Saved segment 3 in map mode, with a white arrow halfway along shot 3.2, zoomed in as many times as given. Each saved
// segment sent is kept in sent. Returns the segment map's drawing, able to capture the pointer.
async function openWithArrow({
  sent = [] as unknown[],
  zoomed = 0,
  user = userEvent.setup(),
} = {}) {
  wideScreen()
  mockApi({
    saved: segmentWithArrow(),
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  for (let press = 0; press < zoomed; press += 1) {
    await user.click(zoomInButton())
  }
  return draggableDrawing(3)
}

// A point to the nearest unit, such as where the arrow is drawn (see arrowAt).
function rounded({ clientX, clientY }: { clientX: number; clientY: number }) {
  return { clientX: Math.round(clientX), clientY: Math.round(clientY) }
}

const tooltip = 'White arrow · Shot 3.2 · Points towards Station 3.2 · Exit'

describe('dragging an arrow on the segment map in map mode', () => {
  it('moves it along its shot with the mouse at the fitted view, by what the pointer moved, without panning', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ user })
    const fitted = stations()
    // Shot 3.2 runs nearly north, so the pointer takes the arrow 5 units down its shot from its centre.
    const offset = (at: { clientX: number; clientY: number }) => moved(at, 0, 5)

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: offset(arrowAt()) },
      { coords: offset(alongShot(1, 0.4)) },
      { coords: offset(alongShot(1, 0.3)) },
      { keys: '[/MouseLeft]' },
    ])

    expect(rounded(arrowAt())).toEqual(rounded(alongShot(1, 0.3)))
    expect(stations()).toEqual(fitted)
    expect(wouldPrompt()).toBe(true)
  })

  it('hides its tooltip during a drag, and opens nothing as the drag ends', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ user })
    await user.pointer({ target: drawing, coords: shotMiddle(1) })
    expect(screen.getByText(tooltip)).toBeVisible()

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: shotMiddle(1) },
      { coords: alongShot(1, 0.3) },
    ])
    expect(screen.queryByText(tooltip)).toBeNull()
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('saves it on another shot it is dragged onto, with its id', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithArrow({ sent, user })

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: shotMiddle(1) },
      { coords: alongShot(0, 0.6) },
      { coords: alongShot(0, 0.5) },
      { keys: '[/MouseLeft]' },
    ])
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, lineMarkers: [{ id: 301 }] },
          { id: 202, lineMarkers: [] },
        ],
      },
    ])
  })

  it('opens its panel after a press on it that moves less than the drag threshold, leaving it where it was', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ user })
    const before = rounded(arrowAt())

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: shotMiddle(1) },
      { coords: moved(shotMiddle(1), 3, 0) },
      { keys: '[/MouseLeft]' },
    ])

    expect(
      screen.getByRole('dialog', { name: 'Arrow on Shot 3.2' }),
    ).toBeInTheDocument()
    expect(rounded(arrowAt())).toEqual(before)
  })

  it('leaves the segment saved when dragged onto another shot and back to where it was', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ user })

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: arrowAt() },
      { coords: alongShot(0, 0.5) },
      { coords: shotMiddle(1) },
      { keys: '[/MouseLeft]' },
    ])

    expect(wouldPrompt()).toBe(false)
  })

  it('puts it back where it was when the drag is cancelled', async () => {
    const drawing = await openWithArrow()
    const before = rounded(arrowAt())
    const mouse = pointerOn(drawing, 'mouse', 1)

    mouse.down(arrowAt())
    mouse.move(alongShot(1, 0.3))
    expect(rounded(arrowAt())).toEqual(rounded(alongShot(1, 0.3)))
    fireEvent.pointerCancel(drawing, { pointerId: 1, pointerType: 'mouse' })

    expect(rounded(arrowAt())).toEqual(before)
    expect(wouldPrompt()).toBe(false)
  })

  it('moves it with one finger that lands beside it, within its touch area, without panning the zoomed segment map', async () => {
    const drawing = await openWithArrow({ zoomed: 2 })
    const zoomed = stations()
    const finger = pointerOn(drawing, 'touch', 1)
    // Shot 3.2 runs nearly north, so the finger is 10 units across from the arrow and the shot.
    const beside = (at: { clientX: number; clientY: number }) =>
      moved(at, 10, 0)

    finger.down(beside(arrowAt()))
    finger.move(beside(alongShot(1, 0.4)))
    finger.move(beside(alongShot(1, 0.3)))
    finger.up(beside(alongShot(1, 0.3)))

    expect(rounded(arrowAt())).toEqual(rounded(alongShot(1, 0.3)))
    expect(stations()).toEqual(zoomed)
  })

  it('pans the zoomed segment map with a drag that starts off the arrow', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ zoomed: 2, user })
    const zoomed = stations()
    const start = shotMiddle(0)

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 20, -30) },
      { keys: '[/MouseLeft]' },
    ])

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
  })

  it('zooms with two fingers, the first on the arrow, leaving the arrow on its shot', async () => {
    const drawing = await openWithArrow()
    const fittedSpacing = spacing()
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const arrow = arrowAt()

    first.down(arrow)
    second.down(moved(arrow, 0, 40))
    first.move(moved(arrow, 0, -20))

    expect(spacing()).toBeCloseTo(fittedSpacing * 1.5)
    expect(rounded(arrowAt())).toEqual(rounded(shotMiddle(1)))
    expect(wouldPrompt()).toBe(false)
  })
})
