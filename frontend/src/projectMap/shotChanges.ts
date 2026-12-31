import type { LineMarkerChange } from '../segments/entry/lineMarkerDraft'
import type { ShotType } from '../segments/api'
import type {
  ProjectMap,
  ProjectMapSegment,
  ProjectMapShot,
  ShotLineMarker,
} from './api'
import { findLineMarker, lineMarkerKey } from './segmentMarks'

// Changes to the shots of a project map as it is drawn, made before the API has stored them (see MapChange).

// What is changed of a line marker on its own: what its panel changes, and where it is, which a drag does.
export type ShotLineMarkerChange = LineMarkerChange &
  Partial<Pick<ShotLineMarker, 'shotId' | 'position'>>

function changeSegments(
  map: ProjectMap,
  change: (segment: ProjectMapSegment) => ProjectMapSegment,
): ProjectMap {
  return {
    ...map,
    groups: map.groups.map(({ segments }) => ({
      segments: segments.map(change),
    })),
  }
}

function changeShots(
  map: ProjectMap,
  change: (shot: ProjectMapShot) => ProjectMapShot,
) {
  return changeSegments(map, (segment) => ({
    ...segment,
    shots: segment.shots.map(change),
  }))
}

export function changeShotType(
  map: ProjectMap,
  shotId: number,
  type: ShotType,
) {
  return changeShots(map, (shot) =>
    shot.id === shotId ? { ...shot, type } : shot,
  )
}

// Adds the line marker after its shot's others. A map read since it was stored has it already, and stays as it is.
export function addLineMarker(
  map: ProjectMap,
  { shotId, ...lineMarker }: ShotLineMarker,
) {
  return changeShots(map, (shot) =>
    shot.id === shotId &&
    !shot.lineMarkers.some(({ id }) => id === lineMarker.id)
      ? { ...shot, lineMarkers: [...shot.lineMarkers, lineMarker] }
      : shot,
  )
}

// Changes the segment's line marker with this id, keeping its place among the others on its shot, or adding it after
// those of another shot of the segment that it moves to. A segment without it stays as it is.
export function changeSegmentLineMarker(
  segment: ProjectMapSegment,
  id: number,
  changes: ShotLineMarkerChange,
): ProjectMapSegment {
  const found = findLineMarker(segment, lineMarkerKey(id))
  if (found === null) {
    return segment
  }
  const { shotId, ...changed } = { ...found.lineMarker, ...changes }
  return {
    ...segment,
    shots: segment.shots.map((shot) => {
      const stays = shot.id === found.lineMarker.shotId && shot.id === shotId
      const lineMarkers = stays
        ? shot.lineMarkers.map((other) => (other.id === id ? changed : other))
        : shot.lineMarkers.filter((other) => other.id !== id)
      return {
        ...shot,
        lineMarkers:
          shot.id === shotId && !stays
            ? [...lineMarkers, changed]
            : lineMarkers,
      }
    }),
  }
}

export function changeLineMarker(
  map: ProjectMap,
  id: number,
  changes: ShotLineMarkerChange,
) {
  return changeSegments(map, (segment) =>
    changeSegmentLineMarker(segment, id, changes),
  )
}

export function removeLineMarker(map: ProjectMap, id: number) {
  return changeShots(map, (shot) => ({
    ...shot,
    lineMarkers: shot.lineMarkers.filter((lineMarker) => lineMarker.id !== id),
  }))
}
