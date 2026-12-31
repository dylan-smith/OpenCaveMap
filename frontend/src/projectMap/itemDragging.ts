import { useRef, useState } from 'react'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { ItemSaves } from './itemSaves'
import { changeSegmentsItem } from './shotChanges'
import { findItem } from './shotItems'
import type { ItemChanges, ShotList } from './shotItems'
import type { MapChange } from './storedMap'

// What a drag to a place, from where it took the item, changes of the item on the segment that has it, or null where it
// changes nothing or there is no such place (see dragChanges).
type ChangesOf<L extends ShotList, To, From> = (
  segment: ProjectMapSegment,
  to: To,
  from: From,
) => ItemChanges<L> | null

// A drag of an item, by its key (see findItem): where the drag has it, and where it took it from.
type ItemDrag<To, From> = { key: string; to: To; from: From }

// What a drag changes: the dragged item on the segment that has it, or null where it changes nothing, as once it is put
// back.
export function draggedItem<L extends ShotList, To, From>(
  segments: ProjectMapSegment[],
  list: L,
  { key, to, from }: ItemDrag<To, From>,
  changesOf: ChangesOf<L, To, From>,
) {
  for (const segment of segments) {
    const found = findItem(segment, list, key)
    const changes = found && changesOf(segment, to, from)
    if (found && changes) {
      return { segment, found, changes }
    }
  }
  return null
}

// The segments laid out with the dragged item where the drag has it, on whichever segment that is.
export function withDraggedItem<L extends ShotList, To, From>(
  laidOut: LaidOutSegment[],
  list: L,
  drag: ItemDrag<To, From>,
  changesOf: ChangesOf<L, To, From>,
): LaidOutSegment[] {
  const segments = laidOut.map(({ segment }) => segment)
  const move = draggedItem(segments, list, drag, changesOf)
  if (move === null) {
    return laidOut
  }
  const changed = changeSegmentsItem(
    segments,
    list,
    move.found.item.id,
    move.changes,
  )
  return laidOut.map((item, index) => ({ ...item, segment: changed[index] }))
}

// Dragging the items of one list on the project map, its line markers or its unsurveyed lines, each by its key. shown
// gives the segments laid out with the item being dragged where the drag has it, which is only drawn until it is
// dropped. moves is what the drawing's drag reports to (see SegmentMapMoves): an item dropped is saved through save where
// it was last moved, and one put back, or dropped where the drag took it from, is left as it is stored.
export function useItemDragging<L extends ShotList, To, From>(
  segments: ProjectMapSegment[],
  saves: ItemSaves<L>,
  changesOf: ChangesOf<L, To, From>,
  save: (change: MapChange) => void,
) {
  const [dragged, setDragged] = useState<ItemDrag<To, From> | null>(null)
  // The last move, which a drop is of, as it was read then: the map can be read again while the pointer rests.
  const last = useRef<ItemDrag<To, From> | null>(null)
  const itemOf = (drag: ItemDrag<To, From>) =>
    draggedItem(segments, saves.list, drag, changesOf)

  return {
    moves: {
      moved: (key: string, to: To, from: From) => {
        const drag = { key, to, from }
        last.current = drag
        setDragged(itemOf(drag) && drag)
      },
      dropped: () => {
        setDragged(null)
        const move = last.current && itemOf(last.current)
        last.current = null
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
