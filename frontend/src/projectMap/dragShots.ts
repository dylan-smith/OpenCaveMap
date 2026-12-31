import type { MapGrab } from '../segments/map/mapPress'
import type { DragShots } from '../segments/map/segmentMapDrag'
import type { Point } from '../segments/map/stationPositions'

// The shots a drag can take what it took to, among every segment drawn (see DragShots). A line marker goes to the
// nearest shot of any segment, as a new unsurveyed line does. An unsurveyed line stays on its own segment even where
// another's shot is nearer, as at a connected point, and has none once no segment has it. points is where every
// segment's stations are drawn, and starts where each segment's start among them (see wholeDrawing).
export function dragShots(
  points: Point[],
  segments: { points: Point[]; unsurveyedLines: { key: string }[] }[],
  starts: number[],
  grab: MapGrab,
): DragShots {
  if (grab.kind === 'lineMarker') {
    return { points, segmentStarts: starts }
  }
  const own = segments.findIndex(({ unsurveyedLines }) =>
    unsurveyedLines.some(({ key }) => key === grab.unsurveyedLine),
  )
  return own < 0
    ? { points: [] }
    : { points: segments[own].points, first: starts[own] }
}
