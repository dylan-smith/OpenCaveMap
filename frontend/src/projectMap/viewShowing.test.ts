import { describe, expect, it } from 'vitest'
import { fittedViewport, viewportFrame } from '../segments/map/viewport'
import type { Viewport } from '../segments/map/viewport'
import { viewShowing } from './viewShowing'

// 200 wide and 100 high, with 10 kept clear at each edge, centred on (100, 50). The drawing is fitted to its width.
const box = { width: 200, height: 100, margin: 10 }
const west = { x: 10, y: 50 }
const middle = { x: 100, y: 50 }
const nearMiddle = { x: 110, y: 40 }
const east = { x: 190, y: 50 }
const frame = viewportFrame([west, middle, nearMiddle, east], box)

function view(zoom: number, x = 0, y = 0): Viewport {
  return { zoom, pan: { x, y } }
}

describe('viewShowing', () => {
  it.each([
    {
      case: 'stays at the fitted view, which has every station in view',
      from: fittedViewport,
      points: [west, east],
      expected: fittedViewport,
    },
    {
      case: 'stays for a station in view, though not at the centre',
      from: view(4),
      points: [nearMiddle],
      expected: view(4),
    },
    {
      case: 'stays when there is nothing to show',
      from: view(4),
      points: [],
      expected: view(4),
    },
    {
      case: 'pans to a station past the edge, at the same zoom',
      from: view(4),
      points: [east],
      expected: view(4, -360),
    },
    {
      case: 'pans to a station inside the edge but not its margin',
      from: view(4, 55),
      points: [nearMiddle],
      expected: view(4, -40, 40),
    },
    {
      case: "pans to a shot's middle when one of its ends is out of view",
      from: view(4, 100),
      points: [middle, nearMiddle],
      expected: view(4, -20, 20),
    },
    {
      case: 'zooms out to a shot too long for the zoom, just until it fits',
      from: view(4),
      points: [middle, east],
      expected: view(2, -90),
    },
  ])('$case', ({ from, points, expected }) => {
    const shown = viewShowing(from, frame, points)

    expect(shown.zoom).toBeCloseTo(expected.zoom)
    expect(shown.pan.x).toBeCloseTo(expected.pan.x)
    expect(shown.pan.y).toBeCloseTo(expected.pan.y)
    // Showing them again moves nothing.
    expect(viewShowing(shown, frame, points)).toBe(shown)
  })
})
