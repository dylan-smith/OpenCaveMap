import { useState } from 'react'
import type { Box } from './fitToBox'
import {
  canPan,
  carryViewport,
  fittedViewport,
  fitView,
  panBy,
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

// What a drag pans: the view shown, whether it can be panned, and how to show it moved by a distance from another view
// in the drawing's units, such as the one shown when the drag started, which gives the view it shows.
export type ViewportPanning = {
  view: Viewport
  enabled: boolean
  pan: (from: Viewport, distance: Point) => Viewport
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, the buttons that change it, and what a drag pans. It starts at the fitted view, and keeps its zoom
// and centre as the drawing is resized. Without zoomable the positions stay fitted and there are no buttons or panning.
export function useSegmentViewport(
  fitted: Point[],
  box: Box,
  zoomable: boolean,
): {
  points: Point[]
  controls: ViewportControls | null
  panning: ViewportPanning | null
} {
  const frame = viewportFrame(fitted, box)
  // The view, with the frame it was made in, so a resize carries it over to the new one.
  const [state, setState] = useState<{ view: Viewport; frame: ViewportFrame }>({
    view: fittedViewport,
    frame,
  })
  const view = carryViewport(state.view, state.frame, frame)

  if (!zoomable) {
    return { points: fitted, controls: null, panning: null }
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
    panning: {
      view,
      enabled: canPan(view, frame),
      pan: (from, distance) => {
        const next = panBy(from, frame, distance)
        setState({ view: next, frame })
        return next
      },
    },
  }
}
