import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { ArrowMoves } from './arrowDrag'
import {
  dragCursor,
  dragFollowed,
  dragLifted,
  dragMoved,
  gestureChange,
  holdsPrimary,
} from './drag'
import { pressDown, pressMove, pressPutBack } from './mapPress'
import type { MapGrab, MapPress } from './mapPress'
import { placingTarget } from './placingSteps'
import type { PlacingGuide } from './placingSteps'
import { drawingPoint, pagePoint } from './pointerTarget'
import type { SegmentMapTarget } from './pointerTarget'
import type { ViewportGestures } from './segmentViewport'
import type { Point } from './stationPositions'
import type { UnsurveyedLineMoves } from './unsurveyedLineDrag'
import { pastDragThreshold } from './viewport'

// What a segment map's drag reports moving: arrows through arrows, and unsurveyed lines through unsurveyedLines. One
// left out isn't taken by a press, which pans instead.
export type SegmentMapMoves = {
  arrows?: ArrowMoves
  unsurveyedLines?: UnsurveyedLineMoves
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
// threshold (see viewport), and two fingers pan and zoom it together (see twoFingerView). A press that takes an arrow or
// an unsurveyed line, given moves for it, drags that instead, at any zoom (see pressDown): past the threshold, each move
// reports the arrow onto the shot nearest it among points, where the stations are drawn, or the unsurveyed line moved
// or re-aimed, showing placing's guide and highlighting the shot it is off (see pressMove). scale is how many of the
// drawing's units one of the readings' is (see drawingScale). A drag of either that is cancelled, or loses the
// drawing's capture, reports a move back to where it was. The drawing captures each pointer, so a drag carries on
// outside it until the pointer is lifted or the capture lost. Null where nothing pans.
export function useSegmentMapDrag(
  gestures: ViewportGestures | null,
  drawing: { width: number; height: number },
  points: Point[],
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
  const takes = (grab: MapGrab) =>
    'arrow' in grab
      ? moves.arrows !== undefined
      : moves.unsurveyedLines !== undefined
  return {
    down: (event, grab) => {
      const starts = press.current === null
      const next = pressDown(
        press.current,
        gestures.canPan,
        grab && takes(grab) ? grab : null,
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
        lift(event.pointerId)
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
      const shown = event.currentTarget.getBoundingClientRect()
      const step = pressMove(
        moved,
        (point) => drawingPoint(point, shown, drawing),
        points,
        scale,
      )
      press.current = dragFollowed(moved)
      if (step && 'gesture' in step) {
        gestures.show(gestureChange(step.gesture))
      } else if (step && 'arrow' in step) {
        moves.arrows?.moved(step.arrow, step.drop, step.start)
      } else if (step) {
        moves.unsurveyedLines?.moved(step.unsurveyedLine, step.to, step.from)
        setGuide(step.guide)
        return { highlight: placingTarget(step.guide) }
      }
      // An unsurveyed line that stays where it was, as its far end comes onto its start, keeps its shot highlighted.
      const line = moved.grab !== null && !('arrow' in moved.grab)
      return { highlight: line ? placingTarget(guide) : undefined }
    },
    up: (event) => lift(event.pointerId),
    cancel: (event) => {
      const putBack = pressPutBack(press.current, event.pointerId)
      if (putBack && 'arrow' in putBack) {
        moves.arrows?.moved(putBack.arrow, putBack.start, putBack.start)
      } else if (putBack) {
        moves.unsurveyedLines?.moved(
          putBack.unsurveyedLine,
          putBack.from,
          putBack.from,
        )
      }
      lift(event.pointerId)
    },
    cursor: dragCursor(dragging, gestures.canPan),
    guide,
  }
}
