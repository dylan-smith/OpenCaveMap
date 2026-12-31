import { describe, expect, it } from 'vitest'
import type { Point } from './stationPositions'
import { fittedViewport, viewportFrame, zoomAbout, zoomIn } from './viewport'
import type { Viewport } from './viewport'
import {
  landsAtOnce,
  retarget,
  transitionDuration,
  transitionProgress,
  transitionView,
} from './viewportTransition'
import type { ViewportTransition } from './viewportTransition'

// 200 wide and 100 high, centred on (100, 50), with a segment that fills its width: "Zoom in" goes 1.5 times about the
// centre. At zoom 4 the segment can pan 412 either way across and 82 up or down.
const frame = viewportFrame(
  [
    { x: 10, y: 70 },
    { x: 190, y: 70 },
    { x: 190, y: 30 },
  ] satisfies Point[],
  { width: 200, height: 100, margin: 10 },
)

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
    [
      'stays where it is between equal views',
      view(2, 10, 5),
      view(2, 10, 5),
      0.5,
      view(2, 10, 5),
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

  // A wheel's notch at (150, 60), away from the centre, from zoom 4 to 4.8, well inside the limits: the point of the
  // segment under the pointer, 37.5 across and 7.5 down from the centre fitted, is drawn under it all the way.
  it.each([0.1, 0.3, halfEased, 0.8])(
    'keeps the point a wheel zooms about under the pointer, at %s of the time',
    (progress) => {
      const from = view(4, -100, -20)
      const to = zoomAbout(from, frame, { x: 150, y: 60 }, 1.2)
      const { zoom, pan } = transitionView(from, to, progress)
      expect(100 + 37.5 * zoom + pan.x).toBeCloseTo(150, 9)
      expect(50 + 7.5 * zoom + pan.y).toBeCloseTo(60, 9)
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
// so the many small steps of a trackpad pinch land at once. A pan of 100 past what goes with the zoom takes the whole time
// too, and a shorter one less, and the longer of the two times is the step's.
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
    [
      'the whole time to fit a view that is only panned',
      view(1, -300, 40),
      fittedViewport,
      200,
    ],
    ['half the time for a pan of 50', view(2), view(2, 30, -40), 100],
    [
      'the zoom’s time for a pan that goes with it',
      view(2, -300, 0),
      view(2 * Math.sqrt(1.2), -300 * Math.sqrt(1.2), 0),
      100,
    ],
    [
      'the pan’s time where it is longer than the zoom’s',
      view(1.01, -300, 0),
      fittedViewport,
      200,
    ],
    ['none for no change', view(2, 10, 0), view(2, 10, 0), 0],
  ])('%s', (_, from, to, expected) => {
    expect(transitionDuration(from, to)).toBeCloseTo(expected, 9)
  })
})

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

  // 40 × 1.5 is over the limit of 50, where "Zoom in" stays.
  it.each<[string, Viewport, Viewport]>([
    ['reaches the limit of 50 times the fitted view', view(30), view(40)],
    ['stays at the limit', view(45), view(50)],
  ])('%s', (_, shown, target) => {
    expect(
      rounded(retarget(shown, target, (from) => zoomIn(from, frame)).to),
    ).toEqual(view(50))
  })
})

// A step lands at once where it has no time, for reduced motion, and during a gesture, whose next move would stop it.
describe('landsAtOnce', () => {
  const step = { from: view(1), to: view(1.5), duration: 200 }
  const still = { from: view(2), to: view(2), duration: 0 }

  it.each<[string, ViewportTransition, boolean, boolean, boolean]>([
    ['not a step with time to move', step, false, false, false],
    ['a step with no time', still, false, false, true],
    ['a step for reduced motion', step, true, false, true],
    ['a step during a gesture', step, false, true, true],
  ])('%s', (_, transition, reducedMotion, gestureUnderWay, expected) => {
    expect(landsAtOnce(transition, reducedMotion, gestureUnderWay)).toBe(
      expected,
    )
  })
})
