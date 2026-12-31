import type { MapLineMarker } from '../segments/map/lineMarkerPlace'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'
import type { ProjectMapSegment } from './api'

// A segment's line markers as a segment map draws them.
export function segmentLineMarkers(
  segment: ProjectMapSegment,
): MapLineMarker[] {
  return segment.shots.flatMap((shot, index) =>
    shot.lineMarkers.map(({ id, position, type, direction, color }) => ({
      key: `line-marker-${id}`,
      shot: index,
      position,
      type,
      direction,
      color,
    })),
  )
}

// A segment's unsurveyed lines as a segment map draws them, their offset distances in metres, as its positions are.
export function segmentUnsurveyedLines(
  segment: ProjectMapSegment,
): MapUnsurveyedLine[] {
  return segment.shots.flatMap((shot, index) =>
    shot.unsurveyedLines.map(
      ({ id, position, offsetDistance, offsetDirection, direction }) => ({
        key: `unsurveyed-line-${id}`,
        shot: index,
        position,
        offsetDistance,
        offsetDirection,
        direction,
      }),
    ),
  )
}
