import { arrowDragged, arrowGrab } from './arrowDrag'
import type {
  ArrowDrop,
  ArrowGrab,
  ArrowStart,
  DraggableArrow,
} from './arrowDrag'
import { dragDown, dragGesture } from './drag'
import type { DragGesture, DragPress } from './drag'
import type { PlacedUnsurveyedLine, PlacingGuide } from './placingSteps'
import { pointerTarget } from './pointerTarget'
import type { Point } from './stationPositions'
import { unsurveyedLineDragged, unsurveyedLineGrab } from './unsurveyedLineDrag'
import type {
  DraggableUnsurveyedLine,
  UnsurveyedLineFrom,
  UnsurveyedLineGrab,
} from './unsurveyedLineDrag'

// What a press on a segment map can take to drag: an arrow, or an end of an unsurveyed line.
export type MapGrab = ArrowGrab | UnsurveyedLineGrab

// A press on the drawing (see DragPress), with what it drags, or null for one that pans and zooms.
export type MapPress = DragPress & { grab: MapGrab | null }

// What a press takes, given where the pointer is, in the drawing's units, or null for a drawing that isn't shown, and
// where the stations, the arrows and the unsurveyed lines are drawn: the arrow or the unsurveyed line the pointer is
// over (see pointerTarget), and of an unsurveyed line the end nearer the pointer (see unsurveyedLineGrab). Null where it
// is over neither.
export function grabbed(
  pointer: Point | null,
  points: Point[],
  arrows: DraggableArrow[],
  unsurveyedLines: DraggableUnsurveyedLine[],
): MapGrab | null {
  const target =
    pointer && pointerTarget(pointer, points, arrows, unsurveyedLines)
  if (!pointer || !target) {
    return null
  }
  const arrow =
    'arrow' in target && arrows.find((found) => found.key === target.arrow)
  if (arrow) {
    return arrowGrab(pointer, arrow)
  }
  const line =
    'unsurveyedLine' in target &&
    unsurveyedLines.find((found) => found.key === target.unsurveyedLine)
  return line ? unsurveyedLineGrab(pointer, line) : null
}

// The press after a pointer goes down on the drawing, given what it takes where that can be dragged, or null for
// nothing, or null where the pointer neither starts a press nor joins the one under way. canPan is whether a mouse or
// pen can pan the view. A pointer down on something it takes starts a press that drags it, at any zoom. Otherwise a
// press starts as dragDown says. A second finger that joins a press drags nothing: before what the press took has moved
// it turns the press into a pan and zoom, and once it has moved it is left out.
export function pressDown(
  press: MapPress | null,
  canPan: boolean,
  grab: MapGrab | null,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
): MapPress | null {
  if (press === null) {
    const next = dragDown(null, grab !== null || canPan, pointer, at)
    return next && { ...next, grab }
  }
  if (press.grab !== null && press.dragging) {
    return null
  }
  const next = dragDown(press, canPan, pointer, at)
  return next && { ...next, grab: null }
}

// What a move of a press past the drag threshold does: pans or pinches the view (see dragGesture), or, for a press that
// drags an arrow, drops it onto the shot nearest it (see arrowDragged), or, for one that drags an unsurveyed line, moves
// or re-aims it, with what placing's guide shows meanwhile (see unsurveyedLineDragged). inDrawing takes a point on the
// page into the drawing's units, and gives null for a drawing that isn't shown. points are where the stations are drawn,
// and scale how many of the drawing's units one of the readings' is (see drawingScale). Null for nothing to do.
export function pressMove(
  press: MapPress,
  inDrawing: (point: Point) => Point | null,
  points: Point[],
  scale: number,
):
  | { gesture: NonNullable<DragGesture> }
  | { arrow: string; drop: ArrowDrop; start: ArrowStart }
  | {
      unsurveyedLine: string
      to: PlacedUnsurveyedLine
      from: UnsurveyedLineFrom
      guide: PlacingGuide
    }
  | null {
  const { grab } = press
  if (grab === null) {
    const gesture = dragGesture(press, inDrawing)
    return gesture && { gesture }
  }
  const pointer = inDrawing(press.pointers[0].at)
  if (pointer === null) {
    return null
  }
  if ('arrow' in grab) {
    const drop = arrowDragged(grab, pointer, points)
    return drop && { arrow: grab.arrow, drop, start: grab.start }
  }
  const dragged = unsurveyedLineDragged(grab, pointer, points, scale)
  return (
    dragged && {
      unsurveyedLine: grab.unsurveyedLine,
      from: grab.from,
      ...dragged,
    }
  )
}

// What a pointer cancelled, or that loses the drawing's capture, puts back: what its press drags, which knows where it
// was, once it has moved. Null for a press that drags nothing or hasn't moved, and for a pointer that isn't its.
export function pressPutBack(
  press: MapPress | null,
  pointerId: number,
): MapGrab | null {
  if (
    !press?.grab ||
    !press.dragging ||
    !press.pointers.some((pointer) => pointer.pointerId === pointerId)
  ) {
    return null
  }
  return press.grab
}
