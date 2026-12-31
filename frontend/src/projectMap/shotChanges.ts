import type { ShotType } from '../segments/api'
import type { ProjectMap, ProjectMapSegment, ProjectMapShot } from './api'
import type { ItemId } from './itemId'
import { findItemById, itemsOf } from './shotItems'
import type { ItemChanges, ShotItem, ShotList } from './shotItems'

// Changes to the shots of a project map as it is drawn, and to the line markers and unsurveyed lines they have (see
// ShotList), made before the API has stored them (see MapChange).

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

// Adds the item, with the id it now has, after its shot's others. A map read since it was stored has it already, and
// stays as it is.
export function addItem<L extends ShotList>(
  map: ProjectMap,
  list: L,
  { shotId, ...item }: ShotItem<L>,
  id: ItemId,
) {
  return changeShots(map, (shot) =>
    shot.id === shotId && !shot[list].some((other) => other.id === id)
      ? { ...shot, [list]: [...shot[list], { ...item, id }] }
      : shot,
  )
}

// Changes the item with this id on whichever of the segments has it, keeping its place among the others on its shot, or
// adding it after those of another shot that it moves to, of any of the segments. Segments without the item, or without
// the shot it moves to, stay as they are.
export function changeSegmentsItem<L extends ShotList>(
  segments: ProjectMapSegment[],
  list: L,
  id: ItemId,
  changes: ItemChanges<L>,
): ProjectMapSegment[] {
  const found = segments
    .map((segment) => findItemById(segment, list, id))
    .find((item) => item !== null)
  if (!found) {
    return segments
  }
  const { shotId, ...changed } = { ...found.item, ...changes }
  if (!segments.some(({ shots }) => shots.some((shot) => shot.id === shotId))) {
    return segments
  }
  const changeShot = (shot: ProjectMapShot): ProjectMapShot => {
    const stays = shot.id === found.item.shotId && shot.id === shotId
    const items = stays
      ? itemsOf(shot, list).map((other) => (other.id === id ? changed : other))
      : itemsOf(shot, list).filter((other) => other.id !== id)
    return {
      ...shot,
      [list]: shot.id === shotId && !stays ? [...items, changed] : items,
    }
  }
  return segments.map((segment) => ({
    ...segment,
    shots: segment.shots.map(changeShot),
  }))
}

export function changeItem<L extends ShotList>(
  map: ProjectMap,
  list: L,
  id: ItemId,
  changes: ItemChanges<L>,
): ProjectMap {
  const changed = changeSegmentsItem(
    map.groups.flatMap(({ segments }) => segments),
    list,
    id,
    changes,
  )
  const byId = new Map(changed.map((segment) => [segment.id, segment]))
  return changeSegments(map, (segment) => byId.get(segment.id) ?? segment)
}

// Gives each item of the list the id that idOf gives for its own.
export function renameItems(
  map: ProjectMap,
  list: ShotList,
  idOf: (id: ItemId) => ItemId,
) {
  return changeShots(map, (shot) => ({
    ...shot,
    [list]: itemsOf(shot, list).map((item) => ({
      ...item,
      id: idOf(item.id),
    })),
  }))
}

export function removeItem(map: ProjectMap, list: ShotList, id: ItemId) {
  return changeShots(map, (shot) => ({
    ...shot,
    [list]: itemsOf(shot, list).filter((item) => item.id !== id),
  }))
}
