import type { MapGrab } from '../segments/map/mapPress'
import type { Point } from '../segments/map/stationPositions'

// The segment that has what a drag took, among every segment drawn, for the drag to go to the nearest shot of it alone:
// so it stays on its own segment even where another's shot is nearer, as at a connected point. points is where its
// stations are drawn, none once no segment has what was taken, and start where they start among every segment's, which
// starts gives for each (see wholeDrawing).
export function ownSegment(
  segments: {
    points: Point[]
    lineMarkers: { key: string }[]
    unsurveyedLines: { key: string }[]
  }[],
  starts: number[],
  grab: MapGrab,
) {
  const own = segments.findIndex(({ lineMarkers, unsurveyedLines }) =>
    grab.kind === 'lineMarker'
      ? lineMarkers.some(({ key }) => key === grab.lineMarker)
      : unsurveyedLines.some(({ key }) => key === grab.unsurveyedLine),
  )
  return own < 0
    ? { points: [], start: 0 }
    : { points: segments[own].points, start: starts[own] }
}
