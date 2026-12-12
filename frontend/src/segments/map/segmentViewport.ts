import { useState } from 'react'
import type { Box } from './fitToBox'
import {
  canPan,
  carryViewport,
  fittedViewport,
  fitView,
  panBy,
  twoFingerView,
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

// What a drag or two fingers move: the view shown, whether a drag can pan it, and how to show it moved from another
// view, such as the one shown when the gesture started, in the drawing's units: by a distance, or by two fingers from
// where they were to where they are (see twoFingerView). Each returns the view it shows.
export type ViewportPanning = {
  view: Viewport
  enabled: boolean
  pan: (from: Viewport, distance: Point) => Viewport
  pinch: (
    from: Viewport,
    before: [Point, Point],
    after: [Point, Point],
  ) => Viewport
}

// The viewport on a segment map that pans and zooms (see viewport), when zoomable is set: the fitted positions as the
// viewport shows them, the buttons that change it, and what a gesture moves. It starts at the fitted view, and keeps its
// zoom and centre as the drawing is resized. Without zoomable the positions stay fitted and there are no buttons or
// panning.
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
  // Every view a gesture sets comes through here, shown at once.
  const follow = (next: Viewport) => {
    setState({ view: next, frame })
    return next
  }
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
      pan: (from, distance) => follow(panBy(from, frame, distance)),
      pinch: (from, before, after) =>
        follow(twoFingerView(from, frame, before, after)),
    },
  }
}
