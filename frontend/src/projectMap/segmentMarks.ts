import type { MapLineMarker } from '../segments/map/lineMarkerPlace'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'
import type { ProjectMapSegment, ShotLineMarker } from './api'

// The keys that name a line marker and an unsurveyed line on the project map, made from their ids, so they are the same
// wherever the segment is drawn or listed, and no two segments share one.
export function lineMarkerKey(id: number) {
  return `line-marker-${id}`
}

export function unsurveyedLineKey(id: number) {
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

// The segment's line marker with this key, as it is saved on its own, and its shot's position along the segment, or null
// where the segment has none.
export function findLineMarker(
  segment: ProjectMapSegment,
  key: string,
): { lineMarker: ShotLineMarker; shot: number } | null {
  for (const [shot, { id: shotId, lineMarkers }] of segment.shots.entries()) {
    const found = lineMarkers.find(({ id }) => lineMarkerKey(id) === key)
    if (found) {
      return { lineMarker: { ...found, shotId }, shot }
    }
  }
  return null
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
