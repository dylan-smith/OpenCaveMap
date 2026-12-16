import { dragDown, dragGesture } from './drag'
import type { DragGesture, DragPress } from './drag'
import { pointerTarget, stationReach } from './pointerTarget'
import type { ArrowAt } from './pointerTarget'
import { distance, distanceToShot, shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// Where a dragged arrow goes: shot, the shot's index along the segment counting from 0, and position, the fraction along
// that shot (see shotFraction).
export type ArrowDrop = { shot: number; position: number }

// Where an arrow was as a drag took it: its shot and position, and order, its place among the line markers on its shot,
// counting from 0.
export type ArrowStart = ArrowDrop & { order: number }

// What a drag of an arrow reports: moved for each move, onto a shot, and putBack for a drag cancelled after the arrow
// has moved, with where it was as the drag took it, so it goes back there. A drag that ends as its pointer is lifted
// keeps the last move.
export type ArrowMoves = {
  moved: (arrow: string, drop: ArrowDrop) => void
  putBack: (arrow: string, start: ArrowStart) => void
}

// An arrow a drag can take: its key, where it is drawn, and where it is on the segment.
export type DraggableArrow = ArrowAt & { start: ArrowStart }

// An arrow a press has taken: its key, where it was, and how far its centre was from the pointer, in the drawing's units.
export type ArrowGrab = { arrow: string; start: ArrowStart; offset: Point }

// A press on the drawing (see DragPress), with the arrow it drags, or null for one that pans and zooms.
export type ArrowPress = DragPress & { grab: ArrowGrab | null }

// The most a pointer can be from a station of a shot for the arrow to snap to it: a station's reach (see stationReach),
// or a quarter of the shot's drawn length where that is less, so the middle of a short shot can still be reached.
function snapReach(from: Point, to: Point) {
  return Math.min(stationReach, distance(from, to) / 4)
}

// Where an arrow dragged to a point goes, given where each station is drawn, both in the drawing's units: onto the
// drawn shot nearest the point, the first of equals, at the fraction of it nearest the point. A point close to one of
// that shot's stations (see snapReach) snaps the arrow to that station, the nearer where both are that close. So at a
// station two shots share, the arrow is on whichever of them the point is nearer. Null where no shot is drawn.
export function arrowDrop(point: Point, points: Point[]): ArrowDrop | null {
  let shot: number | null = null
  let shotDistance = Infinity
  for (const [index, to] of points.slice(1).entries()) {
    const away = distanceToShot(point, points[index], to)
    if (away < shotDistance) {
      shot = index
      shotDistance = away
    }
  }
  if (shot === null) {
    return null
  }
  const from = points[shot]
  const to = points[shot + 1]
  const fromDistance = distance(point, from)
  const toDistance = distance(point, to)
  if (Math.min(fromDistance, toDistance) <= snapReach(from, to)) {
    return { shot, position: fromDistance <= toDistance ? 0 : 1 }
  }
  return { shot, position: shotFraction(point, from, to) }
}

// The arrow a press takes, given where the pointer is, in the drawing's units, or null for a drawing that isn't shown,
// and where the stations and the arrows are drawn: the arrow the pointer is over (see pointerTarget), with how far its
// centre is from the pointer. Null where it isn't over one.
export function grabbedArrow(
  pointer: Point | null,
  points: Point[],
  arrows: DraggableArrow[],
): ArrowGrab | null {
  const target = pointer && pointerTarget(pointer, points, arrows)
  const arrow =
    target && 'arrow' in target
      ? arrows.find((found) => found.key === target.arrow)
      : undefined
  return pointer && arrow
    ? {
        arrow: arrow.key,
        start: arrow.start,
        offset: { x: arrow.x - pointer.x, y: arrow.y - pointer.y },
      }
    : null
}

// The press after a pointer goes down on the drawing, given the arrow it lands on, or null for none, or null where the
// pointer neither starts a press nor joins the one under way. canPan is whether a mouse or pen can pan the view, and
// takesArrows whether a drag can move an arrow. A pointer down on an arrow, where arrows can be moved, starts a press
// that drags it, at any zoom. Otherwise a press starts as dragDown says. A second finger that joins a press drags no
// arrow: before the arrow has moved it turns the press into a pan and zoom, and once it has moved it is left out.
export function pressDown(
  press: ArrowPress | null,
  { canPan, takesArrows }: { canPan: boolean; takesArrows: boolean },
  grab: ArrowGrab | null,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
): ArrowPress | null {
  if (press === null) {
    const taken = takesArrows ? grab : null
    const next = dragDown(null, taken !== null || canPan, pointer, at)
    return next && { ...next, grab: taken }
  }
  if (press.grab !== null && press.dragging) {
    return null
  }
  const next = dragDown(press, canPan, pointer, at)
  return next && { ...next, grab: null }
}

// What a move of a press past the drag threshold does: pans or pinches the view (see dragGesture), or, for a press that
// drags an arrow, drops it where its centre would be, kept as far from the pointer as it was when taken (see
// arrowDrop), so it moves by what the pointer moved. inDrawing takes a point on the page into the drawing's units, and
// gives null for a drawing that isn't shown. Null for nothing to do.
export function pressMove(
  press: ArrowPress,
  inDrawing: (point: Point) => Point | null,
  points: Point[],
):
  | { gesture: NonNullable<DragGesture> }
  | { arrow: string; drop: ArrowDrop }
  | null {
  if (press.grab === null) {
    const gesture = dragGesture(press, inDrawing)
    return gesture && { gesture }
  }
  const pointer = inDrawing(press.pointers[0].at)
  const { arrow, offset } = press.grab
  const drop =
    pointer &&
    arrowDrop({ x: pointer.x + offset.x, y: pointer.y + offset.y }, points)
  return drop && { arrow, drop }
}

// What a pointer cancelled, or that loses the drawing's capture, puts back: the arrow its press drags and where it was,
// once the arrow has moved. Null for a press that drags no arrow or hasn't moved, and for a pointer that isn't its.
export function pressPutBack(
  press: ArrowPress | null,
  pointerId: number,
): { arrow: string; start: ArrowStart } | null {
  if (
    !press?.grab ||
    !press.dragging ||
    !press.pointers.some((pointer) => pointer.pointerId === pointerId)
  ) {
    return null
  }
  return { arrow: press.grab.arrow, start: press.grab.start }
}
