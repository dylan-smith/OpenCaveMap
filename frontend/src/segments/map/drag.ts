import type { Point } from './stationPositions'
import { panBy, twoFingerView } from './viewport'
import type { ViewportChange } from './viewport'

// The rules of a drag on a segment map (see useSegmentMapDrag): a mouse or pen held down on it, or one or two fingers.
// A drag follows the hand move by move: each move changes the view shown by what the pointers did since the last move
// it followed. So a drag takes over from a transition where it is, goes on from a change made during it, such as a
// zoom of the wheel, and turns back at once from a limit.

// A pointer down on the drawing: where it was when the drag last followed it, or where it went down, and where it is
// now, in pixels on the page.
export type DragPointer = { pointerId: number; from: Point; at: Point }

// The pointers down on the drawing, one mouse or pen or one or two fingers, whether they are fingers, and whether the
// press has moved far enough to be a drag.
export type DragPress = {
  touch: boolean
  pointers: DragPointer[]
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

// The pointers followed to where they are, so the next move goes on from there.
function followed(pointers: DragPointer[]) {
  return pointers.map((pointer) => ({ ...pointer, from: pointer.at }))
}

// The press after a pointer goes down on the drawing, or null where it neither starts a press nor joins the one under
// way. A press of a mouse or pen starts one (see startsDrag), and so does a finger, which zooms with a second even at
// the fitted view. A second finger joins one finger, from where both are, as a drag. A third finger, and a finger with
// a mouse or pen or the other way round, are left out.
export function dragDown(
  press: DragPress | null,
  canPan: boolean,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
): DragPress | null {
  const touch = pointer.pointerType === 'touch'
  const down = { pointerId: pointer.pointerId, from: at, at }
  if (press === null) {
    if (!touch && !startsDrag(canPan, pointer.pointerType, pointer.button)) {
      return null
    }
    return { touch, pointers: [down], dragging: false }
  }
  if (!touch || !press.touch || press.pointers.length !== 1) {
    return null
  }
  return {
    touch,
    pointers: [...followed(press.pointers), down],
    dragging: true,
  }
}

// The press with one of its pointers moved to a point, or null for a pointer that isn't one of its.
export function dragMoved<P extends DragPress>(
  press: P,
  pointerId: number,
  at: Point,
): P | null {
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

// What a move asks of the view: a pan by a distance, or a pinch from where two fingers were to where they are, all in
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

// The change a gesture makes to the view shown: a pan, kept within the view's limits, or a pinch (see twoFingerView).
export function gestureChange(
  gesture: NonNullable<DragGesture>,
): ViewportChange {
  return 'pan' in gesture
    ? (view, frame) => panBy(view, frame, gesture.pan)
    : (view, frame) =>
        twoFingerView(view, frame, gesture.pinch.from, gesture.pinch.to)
}

// The press once a move has been followed, as a drag: the next move goes on from where its pointers are.
export function dragFollowed<P extends DragPress>(press: P): P {
  return { ...press, pointers: followed(press.pointers), dragging: true }
}

// The press after one of its pointers is lifted, or loses the drawing's capture: null once none is left, and otherwise
// the others, from where they are, so the drag carries on without a jump. A pointer that isn't one of its leaves it as
// it is.
export function dragLifted<P extends DragPress>(
  press: P,
  pointerId: number,
): P | null {
  const left = press.pointers.filter(
    (pointer) => pointer.pointerId !== pointerId,
  )
  if (left.length === press.pointers.length) {
    return press
  }
  return left.length === 0 ? null : { ...press, pointers: followed(left) }
}
