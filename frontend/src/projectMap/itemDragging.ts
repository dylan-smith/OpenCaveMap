import { useRef, useState } from 'react'
import type { LaidOutSegment } from './groupLayout'
import type { ItemSaves } from './itemSaves'
import { itemChange } from './shotChanges'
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

// The dragged item where the segments laid out have it, with the segment that has it, or null once it has gone.
function itemLaidOut<L extends ShotList>(
  laidOut: LaidOutSegment[],
  list: L,
  key: string,
) {
  for (const { segment } of laidOut) {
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
  const dragged = itemLaidOut(laidOut, list, key)
  if (dragged === null) {
    return laidOut
  }
  const change = itemChange(
    laidOut.map(({ segment }) => segment),
    list,
    dragged.found.item.id,
    changes,
  )
  return laidOut.map((item) => ({ ...item, segment: change(item.segment) }))
}

// What dropping the dragged item saves: the item where it is stored, with the segment that has it, what the drag changes
// of it, and the id of the segment it is then on. Null for a drag that changes nothing, and once the item has gone.
export function droppedItem<L extends ShotList>(
  laidOut: LaidOutSegment[],
  list: L,
  drag: ItemDrag<L> | null,
) {
  const stored = drag && itemLaidOut(laidOut, list, drag.key)
  const shown =
    drag && itemLaidOut(withDraggedItem(laidOut, list, drag), list, drag.key)
  return (
    stored &&
    shown && {
      ...stored,
      changes: drag.changes,
      droppedOn: shown.segment.id,
    }
  )
}

// Dragging the items of one list on the project map, its line markers or its unsurveyed lines, each by its key, on the
// drawing of the segments laid out. shown gives them with the item being dragged where the drag has it, which is only
// drawn until it is dropped. moves is what the drawing's drag reports to (see SegmentMapMoves): for an item
// dropped, dropped is given the change that saves it where it was last moved, and the id of the segment it is then on.
// One put back, or dropped where the drag took it from, is left as it is stored.
export function useItemDragging<L extends ShotList, To, From>(
  laidOut: LaidOutSegment[],
  saves: ItemSaves<L>,
  changesOf: ChangesOf<L, To, From>,
  dropped: (change: MapChange, segmentId: number) => void,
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
        const drop = droppedItem(laidOut, saves.list, last.current)
        last.current = null
        setDragged(null)
        if (drop !== null) {
          dropped(
            saves.change(drop.segment, drop.found, drop.changes),
            drop.droppedOn,
          )
        }
      },
    },
    shown: (drawn: LaidOutSegment[]) =>
      dragged === null ? drawn : withDraggedItem(drawn, saves.list, dragged),
  }
}
