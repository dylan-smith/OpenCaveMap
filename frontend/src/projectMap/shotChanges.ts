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

// What changes the item with this id in each of the segments, whichever has it, keeping its place among the others on its
// shot, or adding it after those of another shot that it moves to, of any of the segments. It leaves every segment as it
// is where none has the item, or the shot it moves to.
export function itemChange<L extends ShotList>(
  segments: ProjectMapSegment[],
  list: L,
  id: ItemId,
  changes: ItemChanges<L>,
): (segment: ProjectMapSegment) => ProjectMapSegment {
  const found = segments
    .map((segment) => findItemById(segment, list, id))
    .find((item) => item !== null)
  if (!found) {
    return (segment) => segment
  }
  const { shotId, ...changed } = { ...found.item, ...changes }
  if (!segments.some(({ shots }) => shots.some((shot) => shot.id === shotId))) {
    return (segment) => segment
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
  return (segment) => ({ ...segment, shots: segment.shots.map(changeShot) })
}

export function changeItem<L extends ShotList>(
  map: ProjectMap,
  list: L,
  id: ItemId,
  changes: ItemChanges<L>,
) {
  const segments = map.groups.flatMap((group) => group.segments)
  return changeSegments(map, itemChange(segments, list, id, changes))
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
