import type { MapGrab } from '../segments/map/mapPress'
import type { Point } from '../segments/map/stationPositions'

// Where the stations are drawn of the segment that has what a drag took, among every segment drawn. A drag goes to the
// nearest shot of these alone, so it stays on its own segment even where another's shot is nearer, as at a connected
// point. None once no segment has it.
export function ownSegmentPoints(
  segments: {
    points: Point[]
    lineMarkers: { key: string }[]
    unsurveyedLines: { key: string }[]
  }[],
  grab: MapGrab,
): Point[] {
  const own = segments.find(({ lineMarkers, unsurveyedLines }) =>
    grab.kind === 'lineMarker'
      ? lineMarkers.some(({ key }) => key === grab.lineMarker)
      : unsurveyedLines.some(({ key }) => key === grab.unsurveyedLine),
  )
  return own?.points ?? []
}
