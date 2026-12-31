import type { RefObject } from 'react'
import { useAnimatedViewport } from './animatedViewport'
import type { Box } from './fitToBox'
import type { SegmentFit } from './segmentFit'
import {
  canPan,
  fitView,
  viewportFrame,
  viewportActions,
  viewportPoints,
  zoomAbout,
  zoomIn,
  zoomOut,
} from './viewport'
import type { ViewportChange } from './viewport'
import type { Point } from './stationPositions'
import { useViewportWheel } from './viewportWheel'

// One of the segment map's buttons: whether it can act, and what it does.
export type ViewportButton = { enabled: boolean; press: () => void }

export type ViewportControls = {
  zoomIn: ViewportButton
  zoomOut: ViewportButton
  fit: ViewportButton
}

// What the gestures that follow the hand change: a drag of a mouse or pen, and one or two fingers. canPan is whether a
// mouse or pen can pan the view, which it can at any zoom wherever there is something to zoom (see canPan); fingers are
// followed either way. show sets the view directly from the view shown (see useAnimatedViewport), and every gesture's
// move goes through it. hold says whether a gesture is under way, so a step taken during it lands at once (see
// landsAtOnce).
export type ViewportGestures = {
  canPan: boolean
  show: (change: ViewportChange) => void
  hold: (held: boolean) => void
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, the buttons that change it, and what the gestures change. It starts at the fitted view, and keeps
// its zoom and centre as the drawing is resized. A wheel over map, the element that holds the drawing and the buttons,
// zooms about the point under the pointer on the drawing, given drawingRef (see useViewportWheel). A press of a button
// and a wheel's notch move to the new view over a transition, and the buttons are for the view it is moving to. "Fit to
// view" fits the segment again too (see useSegmentFit), so it can act at the fitted view when that fit is stale. Without
// zoomable the positions stay fitted, and there are no buttons, no gestures and no wheel. step moves the view by any
// other change, over a transition as a button's press does.
export function useSegmentViewport(
  { points: fitted, stale, refit }: SegmentFit,
  box: Box,
  zoomable: boolean,
  map: RefObject<HTMLElement | null>,
): {
  points: Point[]
  controls: ViewportControls | null
  gestures: ViewportGestures | null
  drawingRef: RefObject<SVGSVGElement | null> | undefined
  step: (change: ViewportChange) => void
} {
  const frame = viewportFrame(fitted, box)
  const { target, shown, step, show, hold } = useAnimatedViewport(frame)
  const drawingRef = useViewportWheel(
    zoomable,
    box,
    (point, factor) =>
      step((view, frame) => zoomAbout(view, frame, point, factor)),
    map,
  )

  if (!zoomable) {
    return { points: fitted, controls: null, gestures: null, drawingRef, step }
  }
  const enabled = viewportActions(target, frame, stale)
  const button = (can: boolean, change: ViewportChange): ViewportButton => ({
    enabled: can,
    press: () => step(change),
  })
  return {
    points: viewportPoints(fitted, shown, frame),
    controls: {
      zoomIn: button(enabled.zoomIn, zoomIn),
      zoomOut: button(enabled.zoomOut, zoomOut),
      fit: {
        enabled: enabled.fit,
        press: () => {
          refit()
          step(fitView)
        },
      },
    },
    gestures: { canPan: canPan(frame), show, hold },
    drawingRef,
    step,
  }
}
