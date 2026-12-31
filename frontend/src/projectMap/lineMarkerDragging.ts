import { useState } from 'react'
import type {
  LineMarkerDrop,
  LineMarkerMoves,
} from '../segments/map/lineMarkerDrag'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { LineMarkerSaves } from './lineMarkerSaves'
import { findLineMarker } from './segmentMarks'
import { changeSegmentLineMarker } from './shotChanges'
import { lineMarkerReplacement } from './shotEdits'
import type { MapChange } from './storedMap'

// A line marker being dragged, by its key, and where on its segment the drag has it.
type Dragged = { key: string; drop: LineMarkerDrop }

// The segment's line marker with this key, its shot's anchor station's id (see MapChange), and what a drag to a place on
// the segment changes of it, or null where the segment has no such line marker or shot.
function lineMarkerMove(
  segment: ProjectMapSegment,
  { key, drop: { shot, position } }: Dragged,
) {
  const found = findLineMarker(segment, key)
  return found && shot < segment.shots.length
    ? {
        lineMarker: found.lineMarker,
        anchorId: segment.stations[found.shot].id,
        changes: { shotId: segment.shots[shot].id, position },
      }
    : null
}

// Dragging the line markers of the project map. shown gives the segments laid out with the line marker being dragged
// where the drag has it, which is only drawn until it is dropped. moves is what the drawing's drag reports to (see
// LineMarkerMoves): a line marker dropped is saved there through save, and one put back, or dropped where the drag took
// it from, is left as it is stored.
export function useLineMarkerDragging(
  segments: ProjectMapSegment[],
  saves: LineMarkerSaves,
  save: (change: MapChange) => void,
) {
  const [dragged, setDragged] = useState<Dragged | null>(null)

  const moves: LineMarkerMoves = {
    moved: (key, drop, start) =>
      setDragged(samePlace(drop, start) ? null : { key, drop }),
    dropped: (key, drop, start) => {
      setDragged(null)
      if (samePlace(drop, start)) {
        return
      }
      for (const segment of segments) {
        const move = lineMarkerMove(segment, { key, drop })
        if (move !== null) {
          save(lineMarkerReplacement(move, move.changes, saves))
        }
      }
    },
  }

  return {
    moves,
    shown: (laidOut: LaidOutSegment[]) =>
      dragged === null
        ? laidOut
        : laidOut.map(({ segment, positions }) => {
            const move = lineMarkerMove(segment, dragged)
            return {
              segment:
                move === null
                  ? segment
                  : changeSegmentLineMarker(
                      segment,
                      move.lineMarker.id,
                      move.changes,
                    ),
              positions,
            }
          }),
  }
}

function samePlace(a: LineMarkerDrop, b: LineMarkerDrop) {
  return a.shot === b.shot && a.position === b.position
}
