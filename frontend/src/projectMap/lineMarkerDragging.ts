import type {
  LineMarkerDrop,
  LineMarkerMoves,
} from '../segments/map/lineMarkerDrag'
import { lineMarkerChanges, lineMarkerSpot } from './dragChanges'
import type { LaidOutSegment } from './groupLayout'
import { useItemDragging } from './itemDragging'
import type { LineMarkerSaves } from './lineMarkerSaves'
import type { MapChange } from './storedMap'

// Dragging the line markers of the segments laid out, each onto a shot of any of them (see useItemDragging). The
// drawing names a shot by its place among every segment's, which can change when the map is read again, so each move is
// kept by the shot's id as it is made.
export function useLineMarkerDragging(
  laidOut: LaidOutSegment[],
  saves: LineMarkerSaves,
  save: (change: MapChange) => void,
) {
  const { moves, shown } = useItemDragging(
    laidOut.map(({ segment }) => segment),
    saves,
    lineMarkerChanges,
    save,
  )
  const spotOf = (drop: LineMarkerDrop) => lineMarkerSpot(laidOut, drop)
  const lineMarkerMoves: LineMarkerMoves = {
    moved: (key, drop, start) => moves.moved(key, spotOf(drop), spotOf(start)),
    dropped: moves.dropped,
  }
  return { moves: lineMarkerMoves, shown }
}
