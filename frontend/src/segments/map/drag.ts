import type { Point } from './stationPositions'
import type { Viewport } from './viewport'

// The rules of a drag on a segment map (see useSegmentMapDrag): a mouse or pen held down on it, or one or two fingers.

// A pointer down on the drawing: where the drag pans from and where it is now, in pixels on the page.
export type DragPointer = { pointerId: number; from: Point; at: Point }

// The pointers down on the drawing, one mouse or pen or one or two fingers, and whether they are fingers; the view
// shown where they pan from, the view the drag last set, and whether it has moved far enough to be a drag.
export type DragPress = {
  touch: boolean
  pointers: DragPointer[]
  view: Viewport
  set: Viewport
  dragging: boolean
}

// Whether a press of a mouse or pen starts a drag: its primary button, where the view can pan. A finger is followed
// whether or not the view can pan (see dragDown).
export function startsDrag(
  canPan: boolean,
  pointerType: string,
  button: number,
) {
  return (
    canPan && (pointerType === 'mouse' || pointerType === 'pen') && button === 0
  )
}

// Whether the primary button is among those held, from a pointer event's buttons. A finger or pen on the screen holds
// the primary button.
export function holdsPrimary(buttons: number) {
  return (buttons & 1) === 1
}

// The drawing's cursor: a grabbing hand during a drag, a grab hand where it can pan, and otherwise the default.
export function dragCursor(dragging: boolean, canPan: boolean) {
  if (dragging) {
    return 'grabbing'
  }
  return canPan ? 'grab' : undefined
}

function sameViewport(a: Viewport, b: Viewport) {
  return a.zoom === b.zoom && a.pan.x === b.pan.x && a.pan.y === b.pan.y
}

// The press begun again from a view shown, with each pointer panning from where it is.
function beginAgain(press: DragPress, shown: Viewport): DragPress {
  return {
    ...press,
    pointers: press.pointers.map((pointer) => ({
      ...pointer,
      from: pointer.at,
    })),
    view: shown,
    set: shown,
  }
}

// The press after a pointer goes down on the drawing, with the view shown, or null where it neither starts a press nor
// joins the one under way. A press of a mouse or pen starts one (see startsDrag), and so does a finger, which zooms
// with a second even at the fitted view. A second finger joins one finger, and the press begins again from where both
// are, as a drag. A third finger, and a finger with a mouse or pen or the other way round, are left out.
export function dragDown(
  press: DragPress | null,
  canPan: boolean,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
  shown: Viewport,
): DragPress | null {
  const touch = pointer.pointerType === 'touch'
  const down = { pointerId: pointer.pointerId, from: at, at }
  if (press === null) {
    if (!touch && !startsDrag(canPan, pointer.pointerType, pointer.button)) {
      return null
    }
    return { touch, pointers: [down], view: shown, set: shown, dragging: false }
  }
  if (!touch || !press.touch || press.pointers.length !== 1) {
    return null
  }
  const again = beginAgain(press, shown)
  return { ...again, pointers: [...again.pointers, down], dragging: true }
}

// The press with one of its pointers moved to a point, or null for a pointer that isn't one of its.
export function dragMoved(
  press: DragPress,
  pointerId: number,
  at: Point,
): DragPress | null {
  if (!press.pointers.some((pointer) => pointer.pointerId === pointerId)) {
    return null
  }
  return {
    ...press,
    pointers: press.pointers.map((pointer) =>
      pointer.pointerId === pointerId ? { ...pointer, at } : pointer,
    ),
  }
}

// The press to pan from, with a view shown. While the view shown is the one the drag last set, the press as it is, so
// the drag follows the hand from where it went down, past a limit and back. Once something else has changed the view,
// such as a zoom or a resize, the press begins again from where the pointers are and that view, so the drag never
// undoes what it didn't do.
export function dragAnchor(press: DragPress, shown: Viewport): DragPress {
  return sameViewport(shown, press.set) ? press : beginAgain(press, shown)
}

// What a press asks of the view: a pan by a distance, or a pinch from where two fingers were to where they are, all in
// the drawing's units, or nothing. inDrawing takes a point on the page into those units, and gives null for a drawing
// that isn't shown.
export type DragGesture =
  | { pan: Point }
  | { pinch: { from: [Point, Point]; to: [Point, Point] } }
  | null

export function dragGesture(
  press: DragPress,
  inDrawing: (point: Point) => Point | null,
): DragGesture {
  const ends = press.pointers.flatMap((pointer) => [
    inDrawing(pointer.from),
    inDrawing(pointer.at),
  ])
  const shown = ends.filter((point): point is Point => point !== null)
  if (shown.length < ends.length) {
    return null
  }
  const [from, at, secondFrom, secondAt] = shown
  if (shown.length === 2) {
    return { pan: { x: at.x - from.x, y: at.y - from.y } }
  }
  return { pinch: { from: [from, secondFrom], to: [at, secondAt] } }
}

// The press after one of its pointers is lifted, or loses the drawing's capture, with the view shown: null once none is
// left, and otherwise begun again from where the others are and that view, so the drag carries on without a jump. A
// pointer that isn't one of its leaves it as it is.
export function dragLifted(
  press: DragPress,
  pointerId: number,
  shown: Viewport,
): DragPress | null {
  const left = press.pointers.filter(
    (pointer) => pointer.pointerId !== pointerId,
  )
  if (left.length === press.pointers.length) {
    return press
  }
  return left.length === 0
    ? null
    : beginAgain({ ...press, pointers: left }, shown)
}
