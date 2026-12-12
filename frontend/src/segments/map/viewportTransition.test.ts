import { describe, expect, it } from 'vitest'
import type { Point } from './stationPositions'
import { fittedViewport, viewportFrame, zoomIn } from './viewport'
import type { Viewport } from './viewport'
import {
  retarget,
  transitionDuration,
  transitionProgress,
  transitionView,
} from './viewportTransition'

function view(zoom: number, x = 0, y = 0): Viewport {
  return { zoom, pan: { x, y } }
}

// A view rounded to a part in a billion, with no negative zero, so rounding, and a zero's sign, don't count.
function rounded({ zoom, pan }: Viewport): Viewport {
  const round = (value: number) => Math.round(value * 1e9) / 1e9 + 0
  return { zoom: round(zoom), pan: { x: round(pan.x), y: round(pan.y) } }
}

// The share of the time at which the ease-out has gone half the way: 1 - (1 - t)³ is a half.
const halfEased = 1 - Math.cbrt(0.5)

describe('transitionView', () => {
  it.each<[string, Viewport, Viewport, number, Viewport]>([
    [
      'is the view it starts from at its start',
      view(1),
      view(4, -90, 30),
      0,
      view(1),
    ],
    [
      'is the view it ends at at its end',
      view(1),
      view(4, -90, 30),
      1,
      view(4, -90, 30),
    ],
    ['stays at its start before it', view(1), view(4, -90, 30), -0.5, view(1)],
    [
      'stays at its end after it',
      view(1),
      view(4, -90, 30),
      1.5,
      view(4, -90, 30),
    ],
    // Halfway from 1 to 4 on a log scale is 2, a third of the way from 1 to 4, and the pan goes as far as the zoom.
    [
      'zooms in evenly on a log scale, the pan going with the zoom',
      view(1),
      view(4, -90, 30),
      halfEased,
      view(2, -30, 10),
    ],
    // Halfway from 4 to 1 is 2, two thirds of the way from 4 to 1.
    [
      'zooms out to the fitted view, panning and zooming together',
      view(4, -90, 30),
      fittedViewport,
      halfEased,
      view(2, -30, 10),
    ],
    [
      'pans at one zoom by the eased share of the way',
      view(2),
      view(2, 40, -20),
      halfEased,
      view(2, 20, -10),
    ],
    // 1 - (1 - ½)³ is ⅞ of the way at half the time: 4 to the ⅞ is 2 to the 1¾.
    [
      'eases out, more than half way at half the time',
      view(1),
      view(4),
      0.5,
      view(2 ** 1.75),
    ],
  ])('%s', (_, from, to, progress, expected) => {
    expect(rounded(transitionView(from, to, progress))).toEqual(
      rounded(expected),
    )
  })

  // A step about the drawing's centre, from zoom 2 to 3, keeps the same point of the segment there all the way: the pan
  // over the zoom stays the same.
  it.each([0.1, 0.3, halfEased, 0.8])(
    'keeps the point a step zooms about where it is, at %s of the time',
    (progress) => {
      const { zoom, pan } = transitionView(
        view(2, -40, 10),
        view(3, -60, 15),
        progress,
      )
      expect(pan.x / zoom).toBeCloseTo(-20, 9)
      expect(pan.y / zoom).toBeCloseTo(5, 9)
    },
  )
})

describe('transitionProgress', () => {
  it.each<[string, number, number, number]>([
    ['none at its start', 0, 200, 0],
    ['half at half its time', 100, 200, 0.5],
    ['all at its time', 200, 200, 1],
    ['all after its time', 250, 200, 1],
    // A frame's time can be a little before the step that started the transition.
    ['none before its start', -3, 200, 0],
    ['all at once for a transition with no time', 0, 0, 1],
  ])('%s', (_, elapsed, duration, expected) => {
    expect(transitionProgress(elapsed, duration)).toBe(expected)
  })
})

// A zoom of a wheel's notch, 1.2, or more takes the whole 200 ms, and a smaller one less, in proportion on a log scale,
// so the many small steps of a trackpad pinch land at once.
describe('transitionDuration', () => {
  it.each<[string, Viewport, Viewport, number]>([
    ['the whole time for a button’s step in', view(1), view(1.5), 200],
    ['the whole time for a button’s step out', view(1.5), view(1), 200],
    ['the whole time for a notch of the wheel', view(2), view(2.4), 200],
    [
      'the whole time to fit the view from the limit',
      view(50, 900, -40),
      fittedViewport,
      200,
    ],
    ['half the time for half a notch', view(1), view(Math.sqrt(1.2)), 100],
    [
      'under a frame for a pinch’s small step',
      view(1),
      view(Math.exp(0.01)),
      200 * (0.01 / Math.log(1.2)),
    ],
    ['none for no change of zoom', view(2), view(2, 10, 0), 0],
  ])('%s', (_, from, to, expected) => {
    expect(transitionDuration(from, to)).toBeCloseTo(expected, 9)
  })
})

// 200 wide and 100 high, with a segment that fills its width: "Zoom in" goes 1.5 times about the centre.
const frame = viewportFrame(
  [
    { x: 10, y: 70 },
    { x: 190, y: 70 },
    { x: 190, y: 30 },
  ] satisfies Point[],
  { width: 200, height: 100, margin: 10 },
)

describe('retarget', () => {
  it('adds each step to the target, and starts again from the view shown', () => {
    let target = fittedViewport
    // Three quick presses of "Zoom in", each while the view shown is some way behind.
    for (const shown of [fittedViewport, view(1.2), view(1.9)]) {
      const transition = retarget(shown, target, (from) => zoomIn(from, frame))
      expect(transition.from).toEqual(shown)
      target = transition.to
    }
    expect(rounded(target)).toEqual(view(1.5 ** 3))
  })

  it.each<[string, Viewport, Viewport, number]>([
    [
      'takes the whole time from a view shown a step or more away',
      view(1.9),
      view(2.25),
      200,
    ],
    // The last step went most of the way already: 2.25 × 1.5 from 3.2 is a zoom of 1.05.
    [
      'takes less from a view shown nearly at the new target',
      view(3.2),
      view(2.25),
      200 * (Math.log(3.375 / 3.2) / Math.log(1.2)),
    ],
  ])('%s', (_, shown, target, expected) => {
    expect(
      retarget(shown, target, (from) => zoomIn(from, frame)).duration,
    ).toBeCloseTo(expected, 6)
  })
})
