import type { ProjectMapSegment, ProjectMapShot } from './api'
import type { ItemId } from './itemId'
import { lineMarkerKey, unsurveyedLineKey } from './segmentMarks'

// The lists a shot of the project map holds of things on or off it, each of which is saved on its own: its line markers
// and its unsurveyed lines.
export type ShotList = 'lineMarkers' | 'unsurveyedLines'

// An item of a list as the project map has it, on its shot.
export type StoredItem<L extends ShotList> = ProjectMapShot[L][number]

// An item of a list with the shot it is on or off, as one is saved on its own.
export type ShotItem<L extends ShotList> = StoredItem<L> & { shotId: number }

// What is changed of an item: some of its values, and its shot, which a drag can change.
export type ItemChanges<L extends ShotList> = Partial<Omit<ShotItem<L>, 'id'>>

const itemKeys = {
  lineMarkers: lineMarkerKey,
  unsurveyedLines: unsurveyedLineKey,
}

// A shot's list, as items of its kind.
export function itemsOf<L extends ShotList>(shot: ProjectMapShot, list: L) {
  return shot[list] as StoredItem<L>[]
}

// The item with this key in a list of the segment's shots, as it is saved on its own, and its shot's position along the
// segment, or null where the segment has none.
export function findItem<L extends ShotList>(
  segment: ProjectMapSegment,
  list: L,
  key: string,
): { item: ShotItem<L>; shot: number } | null {
  for (const [index, shot] of segment.shots.entries()) {
    const found = itemsOf(shot, list).find(
      ({ id }) => itemKeys[list](id) === key,
    )
    if (found) {
      return { item: { ...found, shotId: shot.id }, shot: index }
    }
  }
  return null
}

// The same for an item by its id.
export function findItemById<L extends ShotList>(
  segment: ProjectMapSegment,
  list: L,
  id: ItemId,
) {
  return findItem(segment, list, itemKeys[list](id))
}
