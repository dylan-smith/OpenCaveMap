import { useState } from 'react'
import type { Box } from './fitToBox'
import {
  carryView,
  fittedView,
  fitView,
  mapFrame,
  mapViewButtons,
  viewPoints,
  zoomIn,
  zoomOut,
} from './mapView'
import type { MapFrame, MapView } from './mapView'
import type { Point } from './stationPositions'

// One of the segment map's buttons: whether it can act, and what it does.
export type MapViewButton = { enabled: boolean; press: () => void }

export type MapViewControls = {
  zoomIn: MapViewButton
  zoomOut: MapViewButton
  fit: MapViewButton
}

// The view of a segment map that pans and zooms (see mapView), when zoomable is set: the fitted positions as the view
// shows them, and the buttons that change it. It starts at the fitted view, and keeps its zoom and centre as the
// drawing is resized. Without zoomable the positions stay fitted and there are no buttons.
export function useSegmentMapView(
  fitted: Point[],
  box: Box,
  zoomable: boolean,
): { points: Point[]; controls: MapViewControls | null } {
  const frame = mapFrame(fitted, box)
  // The view, with the frame it was made in, so a resize carries it over to the new one.
  const [state, setState] = useState<{ view: MapView; frame: MapFrame }>({
    view: fittedView,
    frame,
  })
  const view = carryView(state.view, state.frame, frame)

  if (!zoomable) {
    return { points: fitted, controls: null }
  }
  const enabled = mapViewButtons(view, frame)
  const button = (
    can: boolean,
    next: (view: MapView, frame: MapFrame) => MapView,
  ): MapViewButton => ({
    enabled: can,
    press: () => setState({ view: next(view, frame), frame }),
  })
  return {
    points: viewPoints(fitted, view, frame),
    controls: {
      zoomIn: button(enabled.zoomIn, zoomIn),
      zoomOut: button(enabled.zoomOut, zoomOut),
      fit: button(enabled.fit, fitView),
    },
  }
}
