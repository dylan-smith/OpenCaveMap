import { useState } from 'react'
import type { RefObject } from 'react'
import type { Box } from './fitToBox'
import {
  carryViewport,
  fittedViewport,
  fitView,
  viewportFrame,
  viewportActions,
  viewportPoints,
  zoomAbout,
  zoomIn,
  zoomOut,
} from './viewport'
import type { ViewportFrame, Viewport } from './viewport'
import type { Point } from './stationPositions'
import { useViewportWheel } from './viewportWheel'

// One of the segment map's buttons: whether it can act, and what it does.
export type ViewportButton = { enabled: boolean; press: () => void }

export type ViewportControls = {
  zoomIn: ViewportButton
  zoomOut: ViewportButton
  fit: ViewportButton
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, and the buttons that change it. It starts at the fitted view, and keeps its zoom and centre as the
// drawing is resized. A wheel over map, the element that holds the drawing and the buttons, zooms about the point
// under the pointer on the drawing, given drawingRef (see useViewportWheel). Without zoomable the positions stay fitted, and there are no buttons and no wheel.
export function useSegmentViewport(
  fitted: Point[],
  box: Box,
  zoomable: boolean,
  map: RefObject<HTMLElement | null>,
): {
  points: Point[]
  controls: ViewportControls | null
  drawingRef: RefObject<SVGSVGElement | null> | undefined
} {
  const frame = viewportFrame(fitted, box)
  // The view, with the frame it was made in, so a resize carries it over to the new one.
  const [state, setState] = useState<{ view: Viewport; frame: ViewportFrame }>({
    view: fittedViewport,
    frame,
  })
  const view = carryViewport(state.view, state.frame, frame)
  // Each wheel event zooms from the view the last one left, though the drawing hasn't been drawn again between them.
  const drawingRef = useViewportWheel(
    zoomable,
    box,
    (point, factor) =>
      setState((last) => ({
        view: zoomAbout(
          carryViewport(last.view, last.frame, frame),
          frame,
          point,
          factor,
        ),
        frame,
      })),
    map,
  )

  if (!zoomable) {
    return { points: fitted, controls: null, drawingRef }
  }
  const enabled = viewportActions(view, frame)
  const button = (
    can: boolean,
    next: (view: Viewport, frame: ViewportFrame) => Viewport,
  ): ViewportButton => ({
    enabled: can,
    press: () => setState({ view: next(view, frame), frame }),
  })
  return {
    points: viewportPoints(fitted, view, frame),
    controls: {
      zoomIn: button(enabled.zoomIn, zoomIn),
      zoomOut: button(enabled.zoomOut, zoomOut),
      fit: button(enabled.fit, fitView),
    },
    drawingRef,
  }
}
