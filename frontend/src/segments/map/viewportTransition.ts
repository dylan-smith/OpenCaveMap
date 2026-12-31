import type { Viewport } from './viewport'
import { notchZoom } from './wheelZoom'

// A transition of a segment map's viewport: from the view shown to a target, over a duration in milliseconds.
export type ViewportTransition = {
  from: Viewport
  to: Viewport
  duration: number
}

// How long a zoom of a wheel's notch or more takes. A smaller one takes less, in proportion on a log scale, so the many
// small steps of a trackpad pinch each land within a frame and the segment map doesn't lag behind the fingers.
const fullDuration = 200

// How far a pan goes that takes as long, in the drawing's units.
const fullPan = 100

// The share of the way an ease-out has gone after a share of its time, both from 0 to 1: fast at first, slowing to a
// stop.
function easeOut(time: number) {
  return 1 - (1 - time) ** 3
}

// How far through a transition is after elapsed milliseconds, from 0 to 1. One with no duration is done at once.
export function transitionProgress(elapsed: number, duration: number) {
  if (duration <= 0) {
    return 1
  }
  return Math.min(1, Math.max(0, elapsed / duration))
}

// How long a step takes: the longer of its zoom's time and its pan's, each in proportion up to fullDuration. The pan
// counted is what is past the pan a zoom about the drawing's centre makes, so a pinch's small step stays short however
// far the view is panned, and "Fit to view" moves at any zoom.
export function transitionDuration(from: Viewport, to: Viewport) {
  const scale = to.zoom / from.zoom
  const steps = Math.abs(Math.log(scale)) / Math.log(notchZoom)
  const panned = Math.hypot(
    to.pan.x - from.pan.x * scale,
    to.pan.y - from.pan.y * scale,
  )
  return fullDuration * Math.min(1, Math.max(steps, panned / fullPan))
}

// Whether a step lands at once, with no transition: one with no duration, one for a system that asks for reduced
// motion, and one taken while a gesture is under way, since the gesture's next move sets the view from the one shown
// and would otherwise stop the transition with the step barely begun.
export function landsAtOnce(
  transition: ViewportTransition,
  reducedMotion: boolean,
  gestureUnderWay: boolean,
) {
  return transition.duration === 0 || reducedMotion || gestureUnderWay
}

// The view part-way through a transition, at a share of its time from 0 to 1, eased out. The zoom goes evenly on a log
// scale, so each doubling takes as long and the movement looks even, where a linear zoom would rush the zoom in and
// crawl the zoom out. The pan goes with the zoom, as far through its way as the zoom's scale is through its own, so
// the one point that the two views draw in the same place stays there all the way: the point a step zooms about
// doesn't drift. At one zoom the pan goes by the eased share of the way.
export function transitionView(
  from: Viewport,
  to: Viewport,
  progress: number,
): Viewport {
  if (progress <= 0) {
    return from
  }
  if (progress >= 1) {
    return to
  }
  const eased = easeOut(progress)
  const scale = to.zoom / from.zoom
  const zoom = from.zoom * scale ** eased
  const share =
    Math.abs(Math.log(scale)) < 1e-9
      ? eased
      : (zoom / from.zoom - 1) / (scale - 1)
  return {
    zoom,
    pan: {
      x: from.pan.x + (to.pan.x - from.pan.x) * share,
      y: from.pan.y + (to.pan.y - from.pan.y) * share,
    },
  }
}

// The transition after more input, a button's press or a wheel's notch: its step is applied to the target, so quick
// steps add up, and the movement starts again from the view shown, with no jump.
export function retarget(
  shown: Viewport,
  target: Viewport,
  step: (view: Viewport) => Viewport,
): ViewportTransition {
  const to = step(target)
  return { from: shown, to, duration: transitionDuration(shown, to) }
}
