import { useRef, useState } from 'react'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { ItemSaves } from './itemSaves'
import { changeSegmentsItem } from './shotChanges'
import { findItem } from './shotItems'
import type { ItemChanges, ShotList } from './shotItems'
import type { MapChange } from './storedMap'

// What a drag to a place on the drawing of the segments laid out, from where it took the item, changes of the item, or
// null where it changes nothing or there is no such place (see dragChanges).
type ChangesOf<L extends ShotList, To, From> = (
  laidOut: LaidOutSegment[],
  to: To,
  from: From,
) => ItemChanges<L> | null

// A drag of an item, by its key (see findItem), and what it changes of the item so far.
type ItemDrag<L extends ShotList> = { key: string; changes: ItemChanges<L> }

// The dragged item where it is stored, with the segment that has it, or null once it has gone.
export function draggedItem<L extends ShotList>(
  segments: ProjectMapSegment[],
  list: L,
  key: string,
) {
  for (const segment of segments) {
    const found = findItem(segment, list, key)
    if (found !== null) {
      return { segment, found }
    }
  }
  return null
}

// The segments laid out with the dragged item where the drag has it, on whichever segment that is.
export function withDraggedItem<L extends ShotList>(
  laidOut: LaidOutSegment[],
  list: L,
  { key, changes }: ItemDrag<L>,
): LaidOutSegment[] {
  const segments = laidOut.map(({ segment }) => segment)
  const dragged = draggedItem(segments, list, key)
  if (dragged === null) {
    return laidOut
  }
  const { id } = dragged.found.item
  const changed = changeSegmentsItem(segments, list, id, changes)
  return laidOut.map((item, index) => ({ ...item, segment: changed[index] }))
}

// Dragging the items of one list on the project map, its line markers or its unsurveyed lines, each by its key, on the
// drawing of the segments laid out. shown gives them with the item being dragged where the drag has it, which is only
// drawn until it is dropped. moves is what the drawing's drag reports to (see SegmentMapMoves): an item dropped is saved
// through save where it was last moved, and one put back, or dropped where the drag took it from, is left as it is
// stored.
export function useItemDragging<L extends ShotList, To, From>(
  laidOut: LaidOutSegment[],
  saves: ItemSaves<L>,
  changesOf: ChangesOf<L, To, From>,
  save: (change: MapChange) => void,
) {
  const [dragged, setDragged] = useState<ItemDrag<L> | null>(null)
  // The last move, which is what a drop saves. What it changes is found as it is made, as the place it names a shot by
  // can be another shot's once the map is read again.
  const last = useRef<ItemDrag<L> | null>(null)

  return {
    moves: {
      moved: (key: string, to: To, from: From) => {
        const changes = changesOf(laidOut, to, from)
        last.current = changes && { key, changes }
        setDragged(last.current)
      },
      dropped: () => {
        const drag = last.current
        last.current = null
        setDragged(null)
        const item =
          drag &&
          draggedItem(
            laidOut.map(({ segment }) => segment),
            saves.list,
            drag.key,
          )
        if (drag && item) {
          save(saves.change(item.segment, item.found, drag.changes))
        }
      },
    },
    shown: (segments: LaidOutSegment[]) =>
      dragged === null
        ? segments
        : withDraggedItem(segments, saves.list, dragged),
  }
}
