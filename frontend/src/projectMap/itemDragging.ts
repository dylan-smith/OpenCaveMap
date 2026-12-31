import { useState } from 'react'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { ItemSaves } from './itemSaves'
import { changeSegmentItem } from './shotChanges'
import { findItem } from './shotItems'
import type { ItemChanges, ShotList } from './shotItems'
import type { MapChange } from './storedMap'

// What a drag to a place on an item's segment, from where it took the item, changes of the item, or null where it
// changes nothing or the segment has no such place (see dragChanges).
type ChangesOf<L extends ShotList, To, From> = (
  segment: ProjectMapSegment,
  to: To,
  from: From,
) => ItemChanges<L> | null

// A drag of an item, by its key (see findItem): where on its segment the drag has it, and where it took it from.
type ItemDrag<To, From> = { key: string; to: To; from: From }

// The dragged item where the segment has it, with what the drag changes of it, or null where it changes nothing there.
function dragMove<L extends ShotList, To, From>(
  segment: ProjectMapSegment,
  list: L,
  { key, to, from }: ItemDrag<To, From>,
  changesOf: ChangesOf<L, To, From>,
) {
  const found = findItem(segment, list, key)
  const changes = found && changesOf(segment, to, from)
  return found && changes && { segment, found, changes }
}

// What a drag changes: the dragged item on its segment, or null where it changes nothing, as once it is put back.
export function draggedItem<L extends ShotList, To, From>(
  segments: ProjectMapSegment[],
  list: L,
  drag: ItemDrag<To, From>,
  changesOf: ChangesOf<L, To, From>,
) {
  for (const segment of segments) {
    const move = dragMove(segment, list, drag, changesOf)
    if (move !== null) {
      return move
    }
  }
  return null
}

// The segments laid out with the dragged item where the drag has it.
export function withDraggedItem<L extends ShotList, To, From>(
  laidOut: LaidOutSegment[],
  list: L,
  drag: ItemDrag<To, From>,
  changesOf: ChangesOf<L, To, From>,
): LaidOutSegment[] {
  return laidOut.map((item) => {
    const move = dragMove(item.segment, list, drag, changesOf)
    return move === null
      ? item
      : {
          ...item,
          segment: changeSegmentItem(
            item.segment,
            list,
            move.found.item.id,
            move.changes,
          ),
        }
  })
}

// Dragging the items of one list on the project map, its line markers or its unsurveyed lines, each by its key. shown
// gives the segments laid out with the item being dragged where the drag has it, which is only drawn until it is
// dropped. moves is what the drawing's drag reports to (see SegmentMapMoves): an item dropped is saved there through
// save, and one put back, or dropped where the drag took it from, is left as it is stored.
export function useItemDragging<L extends ShotList, To, From>(
  segments: ProjectMapSegment[],
  saves: ItemSaves<L>,
  changesOf: ChangesOf<L, To, From>,
  save: (change: MapChange) => void,
) {
  const [dragged, setDragged] = useState<ItemDrag<To, From> | null>(null)
  const itemOf = (drag: ItemDrag<To, From>) =>
    draggedItem(segments, saves.list, drag, changesOf)

  return {
    moves: {
      moved: (key: string, to: To, from: From) => {
        const drag = { key, to, from }
        setDragged(itemOf(drag) && drag)
      },
      dropped: (key: string, to: To, from: From) => {
        setDragged(null)
        const move = itemOf({ key, to, from })
        if (move !== null) {
          save(saves.change(move.segment, move.found, move.changes))
        }
      },
    },
    shown: (laidOut: LaidOutSegment[]) =>
      dragged === null
        ? laidOut
        : withDraggedItem(laidOut, saves.list, dragged, changesOf),
  }
}
