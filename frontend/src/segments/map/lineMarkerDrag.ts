import { dragDown, dragGesture } from './drag'
import type { DragGesture, DragPress } from './drag'
import { pointerTarget } from './pointerTarget'
import type { LineMarkerAt } from './pointerTarget'
import { distanceToShot, shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// Where a dragged line marker goes: shot, the shot's index along the segment counting from 0, and position, the
// fraction along that shot (see shotFraction).
export type LineMarkerDrop = { shot: number; position: number }

// Where a line marker was as a drag took it: its shot and position, and order, its place among the line markers on its
// shot, counting from 0.
export type LineMarkerStart = LineMarkerDrop & { order: number }

// What a drag of a line marker reports: moved for each move, onto a shot, with where the drag took it from. A drag
// cancelled after the line marker has moved reports a move back to where it started. A drag that ends as its pointer is
// lifted keeps the last move.
export type LineMarkerMoves = {
  moved: (
    lineMarker: string,
    drop: LineMarkerDrop,
    start: LineMarkerStart,
  ) => void
}

// A line marker a drag can take: its key, where it is drawn, and where it is on the segment.
export type DraggableLineMarker = LineMarkerAt & { start: LineMarkerStart }

// A line marker a press has taken: its key, where it was, and how far its centre was from the pointer, in the
// drawing's units.
export type LineMarkerGrab = {
  lineMarker: string
  start: LineMarkerStart
  offset: Point
}

// A press on the drawing (see DragPress), with the line marker it drags, or null for one that pans and zooms.
export type LineMarkerPress = DragPress & { grab: LineMarkerGrab | null }

// Where a line marker dragged to a point goes, given where each station is drawn, both in the drawing's units: onto the
// drawn shot nearest the point, the first of equals, at the fraction of it nearest the point. So near a station two
// shots share, the line marker is on whichever of them the point is nearer. Null where no shot is drawn.
export function lineMarkerDrop(
  point: Point,
  points: Point[],
): LineMarkerDrop | null {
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
  return { shot, position: shotFraction(point, points[shot], points[shot + 1]) }
}

// The line marker a press takes, given where the pointer is, in the drawing's units, or null for a drawing that isn't
// shown, and where the stations and the line markers are drawn: the line marker the pointer is over (see
// pointerTarget), with how far its centre is from the pointer. Null where it isn't over one.
export function grabbedLineMarker(
  pointer: Point | null,
  points: Point[],
  lineMarkers: DraggableLineMarker[],
): LineMarkerGrab | null {
  const target = pointer && pointerTarget(pointer, points, lineMarkers)
  const lineMarker =
    target && 'lineMarker' in target
      ? lineMarkers.find((found) => found.key === target.lineMarker)
      : undefined
  return pointer && lineMarker
    ? {
        lineMarker: lineMarker.key,
        start: lineMarker.start,
        offset: { x: lineMarker.x - pointer.x, y: lineMarker.y - pointer.y },
      }
    : null
}

// The press after a pointer goes down on the drawing, given the line marker it lands on, or null for none, or null
// where the pointer neither starts a press nor joins the one under way. canPan is whether a mouse or pen can pan the
// view, and takesLineMarkers whether a drag can move a line marker. A pointer down on a line marker, where line markers
// can be moved, starts a press that drags it, at any zoom. Otherwise a press starts as dragDown says. A second finger
// that joins a press drags no line marker: before the line marker has moved it turns the press into a pan and zoom,
// and once it has moved it is left out.
export function pressDown(
  press: LineMarkerPress | null,
  { canPan, takesLineMarkers }: { canPan: boolean; takesLineMarkers: boolean },
  grab: LineMarkerGrab | null,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
): LineMarkerPress | null {
  if (press === null) {
    const taken = takesLineMarkers ? grab : null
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
// drags a line marker, drops it where its centre would be, kept as far from the pointer as it was when taken (see
// lineMarkerDrop), so it moves by what the pointer moved. inDrawing takes a point on the page into the drawing's units,
// and gives null for a drawing that isn't shown. Null for nothing to do.
export function pressMove(
  press: LineMarkerPress,
  inDrawing: (point: Point) => Point | null,
  points: Point[],
):
  | { gesture: NonNullable<DragGesture> }
  | { lineMarker: string; drop: LineMarkerDrop; start: LineMarkerStart }
  | null {
  if (press.grab === null) {
    const gesture = dragGesture(press, inDrawing)
    return gesture && { gesture }
  }
  const pointer = inDrawing(press.pointers[0].at)
  const { lineMarker, start, offset } = press.grab
  const drop =
    pointer &&
    lineMarkerDrop({ x: pointer.x + offset.x, y: pointer.y + offset.y }, points)
  return drop && { lineMarker, drop, start }
}

// What a pointer cancelled, or that loses the drawing's capture, puts back: the line marker its press drags and where
// it was, once the line marker has moved. Null for a press that drags no line marker or hasn't moved, and for a pointer
// that isn't its.
export function pressPutBack(
  press: LineMarkerPress | null,
  pointerId: number,
): { lineMarker: string; start: LineMarkerStart } | null {
  if (
    !press?.grab ||
    !press.dragging ||
    !press.pointers.some((pointer) => pointer.pointerId === pointerId)
  ) {
    return null
  }
  return { lineMarker: press.grab.lineMarker, start: press.grab.start }
}
