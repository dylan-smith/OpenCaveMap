import { lineMarkerDragged, lineMarkerGrab } from './lineMarkerDrag'
import type {
  LineMarkerDrop,
  LineMarkerGrab,
  LineMarkerMoves,
  LineMarkerStart,
  DraggableLineMarker,
} from './lineMarkerDrag'
import { dragDown, dragFollowed, dragGesture } from './drag'
import type { DragGesture, DragPress } from './drag'
import type { PlacedUnsurveyedLine, PlacingGuide } from './placingSteps'
import { byTarget, pointerTarget } from './pointerTarget'
import type { Point } from './stationPositions'
import { unsurveyedLineDragged, unsurveyedLineGrab } from './unsurveyedLineDrag'
import type {
  DraggableUnsurveyedLine,
  UnsurveyedLineFrom,
  UnsurveyedLineGrab,
  UnsurveyedLineMoves,
} from './unsurveyedLineDrag'

// Each kind of thing a press on a segment map can take to drag, with what it holds once taken. A new kind is added
// here, and the type checker then asks for it wherever kinds are told apart (see byKind).
type Grabs = { lineMarker: LineMarkerGrab; unsurveyedLine: UnsurveyedLineGrab }

type GrabKind = keyof Grabs

// What a press has taken: one of the kinds above, named by kind.
export type MapGrab = { [K in GrabKind]: { kind: K } & Grabs[K] }[GrabKind]

// A move a drag reports, of the kind it took: a line marker dropped onto a shot, or an unsurveyed line moved or
// re-aimed, each with where the drag took it from.
export type MapMove =
  | {
      kind: 'lineMarker'
      lineMarker: string
      drop: LineMarkerDrop
      start: LineMarkerStart
    }
  | {
      kind: 'unsurveyedLine'
      unsurveyedLine: string
      to: PlacedUnsurveyedLine
      from: UnsurveyedLineFrom
    }

// What a segment map's drag reports moving, of each kind. A kind left out isn't taken by a press, which pans instead.
export type SegmentMapMoves = {
  lineMarker?: LineMarkerMoves
  unsurveyedLine?: UnsurveyedLineMoves
}

// A press on the drawing (see DragPress), with what it drags, or null for one that pans and zooms, and the last move of
// that it has reported, or null for none.
export type MapPress = DragPress & {
  grab: MapGrab | null
  lastMove: MapMove | null
}

// What the handler for a grab's or a move's kind gives for it.
function byKind<T extends { kind: GrabKind }, R>(
  item: T,
  handlers: { [K in GrabKind]: (item: Extract<T, { kind: K }>) => R },
): R {
  return (handlers[item.kind] as (item: T) => R)(item)
}

// What a press takes, given where the pointer is, in the drawing's units, or null for a drawing that isn't shown, and
// where the stations, the line markers and the unsurveyed lines are drawn: the line marker or the unsurveyed line the
// pointer is over (see pointerTarget), and of an unsurveyed line the end nearer the pointer (see unsurveyedLineGrab).
// Null where it is over neither.
export function grabbed(
  pointer: Point | null,
  points: Point[],
  lineMarkers: DraggableLineMarker[],
  unsurveyedLines: DraggableUnsurveyedLine[],
): MapGrab | null {
  const target =
    pointer && pointerTarget(pointer, points, { lineMarkers, unsurveyedLines })
  if (!pointer || !target) {
    return null
  }
  return byTarget<MapGrab | null>(target, {
    station: () => null,
    shot: () => null,
    lineMarker: (key) => {
      const lineMarker = lineMarkers.find((found) => found.key === key)
      return lineMarker
        ? { kind: 'lineMarker', ...lineMarkerGrab(pointer, lineMarker) }
        : null
    },
    unsurveyedLine: (key) => {
      const line = unsurveyedLines.find((found) => found.key === key)
      return line
        ? { kind: 'unsurveyedLine', ...unsurveyedLineGrab(pointer, line) }
        : null
    },
  })
}

// The press after a pointer goes down on the drawing, given what it lands on, or null for nothing, or null where the
// pointer neither starts a press nor joins the one under way. canPan is whether a mouse or pen can pan the view, and
// moves what a drag can move, of each kind. A pointer down on something of a kind that can be moved starts a press that
// drags it, at any zoom. Otherwise a press starts as dragDown says. A second finger that joins a press drags nothing:
// before what the press took has moved it turns the press into a pan and zoom, and once it has moved it is left out.
export function pressDown(
  press: MapPress | null,
  { canPan, moves }: { canPan: boolean; moves: SegmentMapMoves },
  grab: MapGrab | null,
  pointer: { pointerId: number; pointerType: string; button: number },
  at: Point,
): MapPress | null {
  if (press === null) {
    const taken = grab && moves[grab.kind] !== undefined ? grab : null
    const next = dragDown(null, taken !== null || canPan, pointer, at)
    return next && { ...next, grab: taken, lastMove: null }
  }
  if (press.grab !== null && press.dragging) {
    return null
  }
  const next = dragDown(press, canPan, pointer, at)
  return next && { ...next, grab: null, lastMove: null }
}

// What a move of a press past the drag threshold does: gesture, a pan or pinch of the view, move, what it moves, and
// guide, what placing's guide shows meanwhile, each null for nothing.
export type PressStep = {
  gesture: NonNullable<DragGesture> | null
  move: MapMove | null
  guide: PlacingGuide | null
}

const nothing: PressStep = { gesture: null, move: null, guide: null }

// What a move of a press past the drag threshold does (see PressStep): pans or pinches the view for a press that takes
// nothing (see dragGesture), drops a line marker onto the shot nearest it (see lineMarkerDragged), or moves or re-aims
// an unsurveyed line, showing placing's guide (see unsurveyedLineDragged). inDrawing takes a point on the page into the
// drawing's units, and gives null for a drawing that isn't shown. points are where the stations are drawn, and scale
// how many of the drawing's units one of the readings' is (see drawingScale). Null where nothing changes: for a pan
// with nothing to show, and where what the press drags stays as the last move left it, guide and all, on a drawing that
// isn't shown and where the drag can't take it anywhere. segmentStarts is for a drawing of several
// segments, where what is dragged can go to any segment's shots (see nearestPoint).
export function pressMove(
  press: MapPress,
  inDrawing: (point: Point) => Point | null,
  points: Point[],
  scale: number,
  segmentStarts?: number[],
): PressStep | null {
  const { grab } = press
  if (grab === null) {
    const gesture = dragGesture(press, inDrawing)
    return gesture && { ...nothing, gesture }
  }
  const pointer = inDrawing(press.pointers[0].at)
  if (pointer === null) {
    return null
  }
  return byKind<MapGrab, PressStep | null>(grab, {
    lineMarker: (taken) => {
      const drop = lineMarkerDragged(taken, pointer, points, segmentStarts)
      const { lineMarker, start } = taken
      return (
        drop && {
          ...nothing,
          move: { kind: 'lineMarker', lineMarker, drop, start },
        }
      )
    },
    unsurveyedLine: (taken) => {
      const dragged = unsurveyedLineDragged(
        taken,
        pointer,
        points,
        scale,
        segmentStarts,
      )
      const { unsurveyedLine, from } = taken
      return (
        dragged && {
          ...nothing,
          move: {
            kind: 'unsurveyedLine',
            unsurveyedLine,
            to: dragged.to,
            from,
          },
          guide: dragged.guide,
        }
      )
    },
  })
}

// The press once a move of it has done what pressMove gives (see dragFollowed).
export function pressFollowed(
  press: MapPress,
  step: PressStep | null,
): MapPress {
  return { ...dragFollowed(press), lastMove: step?.move ?? press.lastMove }
}

// What a pointer lifted drops: the last move its press reported. Null for a press that has moved nothing, and for a
// pointer that isn't its.
export function pressDrop(
  press: MapPress | null,
  pointerId: number,
): MapMove | null {
  return press?.pointers.some((pointer) => pointer.pointerId === pointerId)
    ? press.lastMove
    : null
}

// What a pointer cancelled, or that loses the drawing's capture, puts back: a move of what its press drags back to
// where it was, once it has moved. Null for a press that drags nothing or hasn't moved, and for a pointer that isn't its.
export function pressPutBack(
  press: MapPress | null,
  pointerId: number,
): MapMove | null {
  if (
    !press?.grab ||
    !press.dragging ||
    !press.pointers.some((pointer) => pointer.pointerId === pointerId)
  ) {
    return null
  }
  return byKind<MapGrab, MapMove>(press.grab, {
    lineMarker: ({ lineMarker, start }) => ({
      kind: 'lineMarker',
      lineMarker,
      drop: start,
      start,
    }),
    unsurveyedLine: ({ unsurveyedLine, from }) => ({
      kind: 'unsurveyedLine',
      unsurveyedLine,
      to: from.line,
      from,
    }),
  })
}

// Reports a move through what moves its kind.
export function sendMove(move: MapMove, moves: SegmentMapMoves) {
  byKind(move, {
    lineMarker: ({ lineMarker, drop, start }) =>
      moves.lineMarker?.moved(lineMarker, drop, start),
    unsurveyedLine: ({ unsurveyedLine, to, from }) =>
      moves.unsurveyedLine?.moved(unsurveyedLine, to, from),
  })
}

// Reports a move as where its drag dropped it, through what moves its kind.
export function sendDrop(move: MapMove, moves: SegmentMapMoves) {
  byKind(move, {
    lineMarker: ({ lineMarker, drop, start }) =>
      moves.lineMarker?.dropped?.(lineMarker, drop, start),
    unsurveyedLine: ({ unsurveyedLine, to, from }) =>
      moves.unsurveyedLine?.dropped?.(unsurveyedLine, to, from),
  })
}
