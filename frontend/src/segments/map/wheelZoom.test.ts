import { describe, expect, it } from 'vitest'
import { wheelZoomFactor } from './wheelZoom'

// A wheel's movement: down the page is positive, in pixels, lines or pages by its mode, and a trackpad pinch comes with
// Ctrl. A notch of a mouse wheel is 100 pixels, or 3 lines, and a pinch is many small movements, each as far as the
// fingers moved.
describe('wheelZoomFactor', () => {
  const pixels = 0
  const lines = 1
  const pages = 2
  it.each<[string, number, number, boolean, number]>([
    ['zooms in a notch by 1.2 as the wheel turns up', -100, pixels, false, 1.2],
    ['zooms out a notch by 1.2 as it turns down', 100, pixels, false, 1 / 1.2],
    ['zooms a notch counted in lines as one in pixels', -3, lines, false, 1.2],
    ['zooms half a notch by half as much', -50, pixels, false, Math.sqrt(1.2)],
    ['zooms no more than a notch at once', -500, pixels, false, 1.2],
    ['zooms a page no more than a notch', 1, pages, false, 1 / 1.2],
    ['zooms a notch with Ctrl as without it', -100, pixels, true, 1.2],
    // A pinch's movement is 100 times the log of the fingers' spread, so the zoom follows them.
    ['follows a small pinch outward', -10, pixels, true, Math.exp(0.1)],
    ['follows a small pinch inward', 10, pixels, true, Math.exp(-0.1)],
    ['zooms nothing on a wheel that moves only across', 0, pixels, false, 1],
  ])('%s', (_, deltaY, deltaMode, ctrlKey, expected) => {
    expect(wheelZoomFactor({ deltaY, deltaMode, ctrlKey })).toBeCloseTo(
      expected,
      9,
    )
  })
})
