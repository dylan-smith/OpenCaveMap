import type { MapGrab } from '../segments/map/mapPress'
import type { DragSegment } from '../segments/map/segmentMapDrag'
import type { Point } from '../segments/map/stationPositions'

// The segment that has what a drag took, among every segment drawn, for the drag to go to the nearest shot of it alone:
// so it stays on its own segment even where another's shot is nearer, as at a connected point. starts is where each
// segment's stations start among every segment's (see wholeDrawing). It has no stations once no segment has what was
// taken.
export function ownSegment(
  segments: {
    points: Point[]
    lineMarkers: { key: string }[]
    unsurveyedLines: { key: string }[]
  }[],
  starts: number[],
  grab: MapGrab,
): DragSegment {
  const own = segments.findIndex(({ lineMarkers, unsurveyedLines }) =>
    grab.kind === 'lineMarker'
      ? lineMarkers.some(({ key }) => key === grab.lineMarker)
      : unsurveyedLines.some(({ key }) => key === grab.unsurveyedLine),
  )
  return own < 0
    ? { points: [], start: 0 }
    : { points: segments[own].points, start: starts[own] }
}
