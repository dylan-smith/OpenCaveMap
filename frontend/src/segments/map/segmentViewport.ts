import { useState } from 'react'
import type { Box } from './fitToBox'
import {
  carryViewport,
  fittedViewport,
  fitView,
  viewportFrame,
  viewportActions,
  viewportPoints,
  zoomIn,
  zoomOut,
} from './viewport'
import type { ViewportFrame, Viewport } from './viewport'
import type { Point } from './stationPositions'

// One of the segment map's buttons: whether it can act, and what it does.
export type ViewportButton = { enabled: boolean; press: () => void }

export type ViewportControls = {
  zoomIn: ViewportButton
  zoomOut: ViewportButton
  fit: ViewportButton
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, and the buttons that change it. It starts at the fitted view, and keeps its zoom and centre as the
// drawing is resized. Without zoomable the positions stay fitted and there are no buttons.
export function useSegmentViewport(
  fitted: Point[],
  box: Box,
  zoomable: boolean,
): { points: Point[]; controls: ViewportControls | null } {
  const frame = viewportFrame(fitted, box)
  // The view, with the frame it was made in, so a resize carries it over to the new one.
  const [state, setState] = useState<{ view: Viewport; frame: ViewportFrame }>({
    view: fittedViewport,
    frame,
  })
  const view = carryViewport(state.view, state.frame, frame)

  if (!zoomable) {
    return { points: fitted, controls: null }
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
  }
}
