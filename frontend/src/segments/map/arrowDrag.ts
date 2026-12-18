import { nearestPoint } from './nearestPoint'
import type { ArrowAt } from './pointerTarget'
import type { Point } from './stationPositions'

// Where a dragged arrow goes: shot, the shot's index along the segment counting from 0, and position, the fraction along
// that shot (see shotFraction).
export type ArrowDrop = { shot: number; position: number }

// Where an arrow was as a drag took it: its shot and position, and order, its place among the line markers on its shot,
// counting from 0.
export type ArrowStart = ArrowDrop & { order: number }

// What a drag of an arrow reports: moved for each move, onto a shot, with where the drag took it from. A drag
// cancelled after the arrow has moved reports a move back to where it started. A drag that ends as its pointer is
// lifted keeps the last move.
export type ArrowMoves = {
  moved: (arrow: string, drop: ArrowDrop, start: ArrowStart) => void
}

// An arrow a drag can take: its key, where it is drawn, and where it is on the segment.
export type DraggableArrow = ArrowAt & { start: ArrowStart }

// An arrow a press has taken: its key, where it was, and how far its centre was from the pointer, in the drawing's units.
export type ArrowGrab = { arrow: string; start: ArrowStart; offset: Point }

// Where an arrow dragged to a point goes, given where each station is drawn, both in the drawing's units: the point on
// the surveyed line nearest it (see nearestPoint). So near a station two shots share, the arrow is on whichever of them
// the point is nearer. Null where no shot is drawn.
function arrowDrop(point: Point, points: Point[]): ArrowDrop | null {
  const nearest = nearestPoint(point, points)
  return nearest && { shot: nearest.shot, position: nearest.position }
}

// What a press on an arrow takes, given where the pointer is: the arrow, with how far its centre is from the pointer.
export function arrowGrab(pointer: Point, arrow: DraggableArrow): ArrowGrab {
  return {
    arrow: arrow.key,
    start: arrow.start,
    offset: { x: arrow.x - pointer.x, y: arrow.y - pointer.y },
  }
}

// Where a drag of an arrow drops it with the pointer at a point: where its centre would be, kept as far from the
// pointer as it was when taken (see arrowDrop), so it moves by what the pointer moved.
export function arrowDragged(
  { offset }: ArrowGrab,
  pointer: Point,
  points: Point[],
): ArrowDrop | null {
  return arrowDrop({ x: pointer.x + offset.x, y: pointer.y + offset.y }, points)
}
