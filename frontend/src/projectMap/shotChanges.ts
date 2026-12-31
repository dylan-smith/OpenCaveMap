import type { LineMarkerChange } from '../segments/entry/lineMarkerDraft'
import type { ShotType } from '../segments/api'
import type { ProjectMap, ProjectMapShot, ShotLineMarker } from './api'

// Changes to the shots of a project map as it is drawn, made before the API has stored them (see MapChange).

function changeShots(
  map: ProjectMap,
  change: (shot: ProjectMapShot) => ProjectMapShot,
): ProjectMap {
  return {
    ...map,
    groups: map.groups.map(({ segments }) => ({
      segments: segments.map((segment) => ({
        ...segment,
        shots: segment.shots.map(change),
      })),
    })),
  }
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

export function changeLineMarker(
  map: ProjectMap,
  id: number,
  changes: LineMarkerChange,
) {
  return changeShots(map, (shot) => ({
    ...shot,
    lineMarkers: shot.lineMarkers.map((lineMarker) =>
      lineMarker.id === id ? { ...lineMarker, ...changes } : lineMarker,
    ),
  }))
}

export function removeLineMarker(map: ProjectMap, id: number) {
  return changeShots(map, (shot) => ({
    ...shot,
    lineMarkers: shot.lineMarkers.filter((lineMarker) => lineMarker.id !== id),
  }))
}
