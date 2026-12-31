import type { MapLineMarker } from '../segments/map/lineMarkerPlace'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'
import type { ProjectMapSegment } from './api'
import type { ItemId } from './itemId'

// The keys that name a line marker and an unsurveyed line on the project map, made from their ids, so they are the same
// wherever the segment is drawn or listed, and no two segments share one.
export function lineMarkerKey(id: ItemId) {
  return `line-marker-${id}`
}

export function unsurveyedLineKey(id: ItemId) {
  return `unsurveyed-line-${id}`
}

// A segment's line markers as a segment map draws them.
export function segmentLineMarkers(
  segment: ProjectMapSegment,
): MapLineMarker[] {
  return segment.shots.flatMap((shot, index) =>
    shot.lineMarkers.map(({ id, position, type, direction, color }) => ({
      key: lineMarkerKey(id),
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
        key: unsurveyedLineKey(id),
        shot: index,
        position,
        offsetDistance,
        offsetDirection,
        direction,
      }),
    ),
  )
}
