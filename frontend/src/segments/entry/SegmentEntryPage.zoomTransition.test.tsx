import { act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { mockApi, openSavedSegment, wideScreen } from '../fixtures'
import {
  draggableDrawing,
  fitButton,
  mapDrawing,
  moved,
  observedResizes,
  pointerOn,
  shifted,
  spacing,
  stationAt,
  stations,
  zoomInButton,
} from '../map/fixtures'
import { highlightedRows } from './fixtures'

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

// The browser's animation frames and its clock, which stands still until frame draws the next frame a number of
// milliseconds on.
function animationFrames() {
  let now = 1000
  let next = 0
  const waiting = new Map<number, FrameRequestCallback>()
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    next += 1
    waiting.set(next, callback)
    return next
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => waiting.delete(id))
  return {
    frame: (after: number) => {
      now += after
      const callbacks = [...waiting.values()]
      waiting.clear()
      act(() => callbacks.forEach((callback) => callback(now)))
    },
  }
}

// Map mode for a system that doesn't ask for reduced motion, so each zoom step moves over about 200 ms.
async function openAnimatedSegment() {
  const frames = animationFrames()
  wideScreen({ reducedMotion: false })
  mockApi()
  await openSavedSegment()
  return frames
}

describe('moving the segment map to its new view in map mode', () => {
  it('passes through the views between, carries on from the view shown when pressed again, and ends at both steps', async () => {
    const user = userEvent.setup()
    const { frame } = await openAnimatedSegment()
    const fittedSpacing = spacing()

    await user.click(zoomInButton())
    // The buttons are for the view it is moving to.
    expect(fitButton()).toBeEnabled()
    frame(50)
    const between = spacing()
    expect(between).toBeGreaterThan(fittedSpacing)
    expect(between).toBeLessThan(fittedSpacing * 1.5)

    // Hover follows the stations where they are drawn now.
    await user.pointer({ target: mapDrawing(3), coords: stationAt(1) })
    expect(highlightedRows()).toEqual(['Station 3.1'])

    await user.click(zoomInButton())
    frame(16)
    expect(spacing()).toBeGreaterThan(between)
    frame(250)
    expect(spacing()).toBeCloseTo(fittedSpacing * 2.25)
  })

  it('stops the movement for a drag, which pans from the view shown', async () => {
    const user = userEvent.setup()
    const { frame } = await openAnimatedSegment()
    await user.click(zoomInButton())
    frame(50)
    const shown = stations()
    const drawing = draggableDrawing(3)
    const start = { clientX: 200, clientY: 150 }

    // Segment 3 is taller than it is wide, so it can be panned up and down part of the way to a zoom of 1.5.
    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: { clientX: 200, clientY: 160 } },
      { keys: '[/MouseLeft]' },
    ])
    frame(250)

    expect(stations()).toEqual(shifted(shown, 0, 10))
  })

  it('lands a zoom of the wheel at once during a drag, so the drag pans on from it in full', async () => {
    const user = userEvent.setup()
    const { frame } = await openAnimatedSegment()
    const fittedSpacing = spacing()
    await user.click(zoomInButton())
    frame(250)
    const drawing = draggableDrawing(3)
    const start = { clientX: 200, clientY: 150 }
    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 0, 10) },
    ])

    fireEvent.wheel(drawing, { ...moved(start, 0, 10), deltaY: -100 })
    await user.pointer({ coords: moved(start, 0, 15) })
    await user.pointer({ keys: '[/MouseLeft]' })
    frame(250)

    expect(spacing()).toBeCloseTo(fittedSpacing * 1.5 * 1.2)
  })

  it('disables "Fit to view" as it is pressed, and "Zoom in" on the press that reaches the limit, before the stations move', async () => {
    const user = userEvent.setup()
    const { frame } = await openAnimatedSegment()
    const fittedSpacing = spacing()

    // 1.5 to the ninth is under 50, and to the tenth over it.
    for (let press = 0; press < 9; press += 1) {
      await user.click(zoomInButton())
    }
    expect(zoomInButton()).toBeEnabled()
    await user.click(zoomInButton())
    expect(zoomInButton()).toBeDisabled()
    expect(spacing()).toBeCloseTo(fittedSpacing)

    frame(250)
    await user.click(fitButton())
    expect(fitButton()).toBeDisabled()
    expect(spacing()).toBeCloseTo(fittedSpacing * 50)
  })

  it('stops the movement for a pinch, which zooms from the view shown', async () => {
    const user = userEvent.setup()
    const { frame } = await openAnimatedSegment()
    await user.click(zoomInButton())
    frame(50)
    const shownSpacing = spacing()
    const drawing = draggableDrawing(3)
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const a = { clientX: 180, clientY: 150 }
    const b = { clientX: 220, clientY: 150 }

    // From 40 apart to 50.
    first.down(a)
    second.down(b)
    second.move(moved(b, 10, 0))
    frame(250)

    expect(spacing()).toBeCloseTo(shownSpacing * 1.25)
  })

  it('ends at the zoom it was moving to when the segment map is resized during the movement', async () => {
    const user = userEvent.setup()
    const { resize } = observedResizes()
    const { frame } = await openAnimatedSegment()
    resize(400, 300)
    await user.click(zoomInButton())
    frame(50)

    resize(800, 500)
    frame(250)
    const zoomedSpacing = spacing()
    await user.click(fitButton())
    frame(250)

    expect(zoomedSpacing).toBeCloseTo(spacing() * 1.5)
  })
})

describe('hover under a pointer that rests on the segment map in map mode', () => {
  it('finds what is under the pointer again as the stations move from under it', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    await user.pointer({ target: mapDrawing(3), coords: stationAt(0) })
    expect(highlightedRows()).toEqual(['Station 3.0'])

    act(() => zoomInButton().focus())
    await user.keyboard('{Enter}')

    // Station 3.0 has moved out from the centre, away from the pointer, which is over nothing now.
    expect(highlightedRows()).toEqual([])
  })
})
