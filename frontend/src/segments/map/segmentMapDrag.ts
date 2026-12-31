import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  dragCursor,
  dragLifted,
  dragMoved,
  gestureChange,
  holdsPrimary,
} from './drag'
import {
  pressDown,
  pressDrop,
  pressFollowed,
  pressMove,
  pressPutBack,
  sendDrop,
  sendMove,
} from './mapPress'
import type { MapGrab, MapPress, SegmentMapMoves } from './mapPress'
import { placingTarget } from './placingSteps'
import type { PlacingGuide } from './placingSteps'
import { drawingPoint, pagePoint } from './pointerTarget'
import type { SegmentMapTarget } from './pointerTarget'
import type { ViewportGestures } from './segmentViewport'
import type { Point } from './stationPositions'
import { pastDragThreshold } from './viewport'

// The shots a drag can take what it took to: points, where their stations are drawn, and segmentStarts, where each
// segment's stations start among the points, where they are several segments' (see nearestPoint). A move names a shot
// by its place among them, and first is the place hover gives the first of them, where that isn't 0.
export type DragShots = {
  points: Point[]
  segmentStarts?: number[]
  first?: number
}

// A drag on a segment map, for useSegmentMapPointer to call from the drawing's handlers. down takes what the pointer
// has taken, or null (see grabbed), and says whether the pointer starts a new gesture, with no press under way. move
// gives, for a move that is part of a drag, which the pointer then isn't hovering, the shot it highlights, as hover
// would, and otherwise null. up ends a pointer's part in the drag as it is lifted, and cancel as it is cancelled or
// loses the drawing's capture. cursor is the drawing's, or undefined for the default. guide is what placing's guide
// shows while an unsurveyed line is dragged, and null otherwise.
export type SegmentMapDrag = {
  down: (event: PointerEvent<SVGSVGElement>, grab: MapGrab | null) => boolean
  move: (
    event: PointerEvent<SVGSVGElement>,
  ) => { highlight: SegmentMapTarget | undefined } | null
  up: (event: PointerEvent<SVGSVGElement>) => void
  cancel: (event: PointerEvent<SVGSVGElement>) => void
  cursor: 'grab' | 'grabbing' | undefined
  guide: PlacingGuide | null
}

// Pans and zooms a segment map's viewport by a drag on it (see drag), move by move from the view shown, through
// gestures.show. The primary mouse or pen button, or one finger, pans it by the distance moved once past the drag
// threshold (see viewport), and two fingers pan and zoom it together (see twoFingerView). A press that takes something
// of a kind moves has a handler for drags that instead, at any zoom (see pressDown): past the threshold, each move is
// reported through moves (see pressMove), a line marker onto the shot nearest it, and an unsurveyed line moved or
// re-aimed, showing placing's guide and highlighting the shot it is off. shotsFor gives the shots that what was taken
// can go to (see DragShots). scale is how many of the drawing's units one of the readings' is (see drawingScale). A
// drag that ends as its pointer is lifted reports its last move as dropped (see sendDrop), and one that is cancelled,
// or loses the drawing's capture, reports a move back to where it was instead (see pressPutBack). The drawing captures
// each pointer, so a drag carries on outside it until the pointer is lifted or the capture lost. Null where nothing
// pans.
export function useSegmentMapDrag(
  gestures: ViewportGestures | null,
  drawing: { width: number; height: number },
  shotsFor: (grab: MapGrab) => DragShots,
  scale: number,
  moves: SegmentMapMoves = {},
): SegmentMapDrag | null {
  const press = useRef<MapPress | null>(null)
  const [dragging, setDragging] = useState(false)
  const [guide, setGuide] = useState<PlacingGuide | null>(null)

  if (gestures === null) {
    return null
  }
  const lift = (pointerId: number) => {
    if (press.current === null) {
      return
    }
    press.current = dragLifted(press.current, pointerId)
    if (press.current === null) {
      gestures.hold(false)
      setDragging(false)
      setGuide(null)
    }
  }
  const drop = (pointerId: number) => {
    const dropped = pressDrop(press.current, pointerId)
    lift(pointerId)
    if (dropped) {
      sendDrop(dropped, moves)
    }
  }
  return {
    down: (event, grab) => {
      const starts = press.current === null
      const next = pressDown(
        press.current,
        { canPan: gestures.canPan, moves },
        grab,
        event,
        pagePoint(event),
      )
      if (next !== null) {
        press.current = next
        gestures.hold(true)
        setDragging(next.dragging)
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return starts
    },
    move: (event) => {
      const moved =
        press.current &&
        dragMoved(press.current, event.pointerId, pagePoint(event))
      if (!moved) {
        return null
      }
      // Without the primary button, as when it is released while another is still held and no pointerup comes.
      if (!holdsPrimary(event.buttons)) {
        drop(event.pointerId)
        return null
      }
      press.current = moved
      const [first] = moved.pointers
      if (!moved.dragging) {
        if (!pastDragThreshold(first.from, first.at)) {
          return null
        }
        setDragging(true)
      }
      const { grab } = moved
      const shots: DragShots = grab === null ? { points: [] } : shotsFor(grab)
      const highlighted = (shown: PlacingGuide | null) =>
        placingTarget(
          shown && { ...shown, shot: shown.shot + (shots.first ?? 0) },
        )
      const shown = event.currentTarget.getBoundingClientRect()
      const step = pressMove(
        moved,
        (point) => drawingPoint(point, shown, drawing),
        shots.points,
        scale,
        shots.segmentStarts,
      )
      press.current = pressFollowed(moved, step)
      if (step === null) {
        // An unsurveyed line that stays where it was, as its far end comes onto its start, keeps its shot highlighted.
        return { highlight: highlighted(guide) }
      }
      if (step.gesture) {
        gestures.show(gestureChange(step.gesture))
      }
      if (step.move) {
        sendMove(step.move, moves)
      }
      setGuide(step.guide)
      return { highlight: highlighted(step.guide) }
    },
    up: (event) => drop(event.pointerId),
    cancel: (event) => {
      const putBack = pressPutBack(press.current, event.pointerId)
      if (putBack) {
        sendMove(putBack, moves)
      }
      lift(event.pointerId)
    },
    cursor: dragCursor(dragging, gestures.canPan),
    guide,
  }
}
