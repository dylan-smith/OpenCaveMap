import type { RefObject } from 'react'
import { useAnimatedViewport } from './animatedViewport'
import type { ViewportChange } from './animatedViewport'
import type { Box } from './fitToBox'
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
import type { Point } from './stationPositions'
import { useViewportWheel } from './viewportWheel'

// One of the segment map's buttons: whether it can act, and what it does.
export type ViewportButton = { enabled: boolean; press: () => void }

export type ViewportControls = {
  zoomIn: ViewportButton
  zoomOut: ViewportButton
  fit: ViewportButton
}

// What a gesture that follows the hand, a drag or a pinch, changes: whether the view can be panned, and show, which sets
// the view directly from the view shown (see useAnimatedViewport).
export type ViewportPanning = {
  enabled: boolean
  show: (change: ViewportChange) => void
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, the buttons that change it, and what a drag pans. It starts at the fitted view, and keeps its zoom
// and centre as the drawing is resized. A wheel over map, the element that holds the drawing and the buttons, zooms
// about the point under the pointer on the drawing, given drawingRef (see useViewportWheel). A press of a button and a
// wheel's notch move to the new view over a transition, and the buttons are for the view it is moving to. Without
// zoomable the positions stay fitted, and there are no buttons, no panning and no wheel.
export function useSegmentViewport(
  fitted: Point[],
  box: Box,
  zoomable: boolean,
  map: RefObject<HTMLElement | null>,
): {
  points: Point[]
  controls: ViewportControls | null
  panning: ViewportPanning | null
  drawingRef: RefObject<SVGSVGElement | null> | undefined
} {
  const frame = viewportFrame(fitted, box)
  const { target, shown, step, show } = useAnimatedViewport(frame)
  const drawingRef = useViewportWheel(
    zoomable,
    box,
    (point, factor) =>
      step((view, frame) => zoomAbout(view, frame, point, factor)),
    map,
  )

  if (!zoomable) {
    return { points: fitted, controls: null, panning: null, drawingRef }
  }
  const enabled = viewportActions(target, frame)
  const button = (can: boolean, change: ViewportChange): ViewportButton => ({
    enabled: can,
    press: () => step(change),
  })
  return {
    points: viewportPoints(fitted, shown, frame),
    controls: {
      zoomIn: button(enabled.zoomIn, zoomIn),
      zoomOut: button(enabled.zoomOut, zoomOut),
      fit: button(enabled.fit, fitView),
    },
    panning: { enabled: canPan(target, frame), show },
    drawingRef,
  }
}
