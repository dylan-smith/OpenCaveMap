import { useState } from 'react'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { ItemSaves } from './itemSaves'
import { changeSegmentItem } from './shotChanges'
import { findItem } from './shotItems'
import type { ItemChanges, ShotList } from './shotItems'
import type { MapChange } from './storedMap'

// Dragging the items of one list on the project map, its line markers or its unsurveyed lines, each by its key (see
// findItem). changesOf gives what a drag to a place on the item's segment, from where it took the item, changes of the
// item, or null where it changes nothing or the segment has no such place. shown gives the segments laid out with the
// item being dragged where the drag has it, which is only drawn until it is dropped. moves is what the drawing's drag
// reports to (see SegmentMapMoves): an item dropped is saved there through save, and one put back, or dropped where the
// drag took it from, is left as it is stored.
export function useItemDragging<L extends ShotList, To, From>(
  segments: ProjectMapSegment[],
  saves: ItemSaves<L>,
  changesOf: (
    segment: ProjectMapSegment,
    to: To,
    from: From,
  ) => ItemChanges<L> | null,
  save: (change: MapChange) => void,
) {
  const [dragged, setDragged] = useState<{
    key: string
    to: To
    from: From
  } | null>(null)

  // The segment's item with this key, with what the drag changes of it, or null where there is nothing to change.
  function moveOn(
    segment: ProjectMapSegment,
    { key, to, from }: { key: string; to: To; from: From },
  ) {
    const found = findItem(segment, saves.list, key)
    const changes = found && changesOf(segment, to, from)
    return found && changes && { found, changes }
  }

  return {
    moves: {
      moved: (key: string, to: To, from: From) => setDragged({ key, to, from }),
      dropped: (key: string, to: To, from: From) => {
        setDragged(null)
        for (const segment of segments) {
          const move = moveOn(segment, { key, to, from })
          if (move !== null) {
            save(saves.change(segment, move.found, move.changes))
          }
        }
      },
    },
    shown: (laidOut: LaidOutSegment[]) =>
      dragged === null
        ? laidOut
        : laidOut.map(({ segment, positions }) => {
            const move = moveOn(segment, dragged)
            return {
              segment:
                move === null
                  ? segment
                  : changeSegmentItem(
                      segment,
                      saves.list,
                      move.found.item.id,
                      move.changes,
                    ),
              positions,
            }
          }),
  }
}
