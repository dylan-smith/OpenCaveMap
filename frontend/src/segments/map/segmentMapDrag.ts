import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  dragCursor,
  dragFollowed,
  dragLifted,
  dragMoved,
  gestureChange,
  holdsPrimary,
} from './drag'
import { pressDown, pressMove, pressPutBack } from './lineMarkerDrag'
import type {
  LineMarkerGrab,
  LineMarkerMoves,
  LineMarkerPress,
} from './lineMarkerDrag'
import { drawingPoint, pagePoint } from './pointerTarget'
import type { ViewportGestures } from './segmentViewport'
import type { Point } from './stationPositions'
import { pastDragThreshold } from './viewport'

// A drag on a segment map, for useSegmentMapPointer to call from the drawing's handlers. down takes the line marker
// the pointer has taken, or null (see grabbedLineMarker), and says whether the pointer starts a new gesture, with no
// press under way. move says whether the move is part of a drag, which the pointer then isn't hovering. up ends a pointer's part in
// the drag as it is lifted, and cancel as it is cancelled or loses the drawing's capture. cursor is the drawing's, or
// undefined for the default.
export type SegmentMapDrag = {
  down: (
    event: PointerEvent<SVGSVGElement>,
    grab: LineMarkerGrab | null,
  ) => boolean
  move: (event: PointerEvent<SVGSVGElement>) => boolean
  up: (event: PointerEvent<SVGSVGElement>) => void
  cancel: (event: PointerEvent<SVGSVGElement>) => void
  cursor: 'grab' | 'grabbing' | undefined
}

// Pans and zooms a segment map's viewport by a drag on it (see drag), move by move from the view shown, through
// gestures.show. The primary mouse or pen button, or one finger, pans it by the distance moved once past the drag
// threshold (see viewport), and two fingers pan and zoom it together (see twoFingerView). With lineMarkerMoves, a
// press that takes a line marker drags the line marker instead, at any zoom (see pressDown): past the threshold, each
// move reports it onto the shot nearest it among points, where the stations are drawn (see pressMove). A drag of a line
// marker that is cancelled, or loses the drawing's capture, reports a move back to where the line marker was. The
// drawing captures each pointer, so a drag carries on outside it until the pointer is lifted or the capture lost. Null
// where nothing pans.
export function useSegmentMapDrag(
  gestures: ViewportGestures | null,
  drawing: { width: number; height: number },
  points: Point[],
  lineMarkerMoves?: LineMarkerMoves,
): SegmentMapDrag | null {
  const press = useRef<LineMarkerPress | null>(null)
  const [dragging, setDragging] = useState(false)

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
    }
  }
  return {
    down: (event, grab) => {
      const starts = press.current === null
      const next = pressDown(
        press.current,
        {
          canPan: gestures.canPan,
          takesLineMarkers: lineMarkerMoves !== undefined,
        },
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
        return false
      }
      // Without the primary button, as when it is released while another is still held and no pointerup comes.
      if (!holdsPrimary(event.buttons)) {
        lift(event.pointerId)
        return false
      }
      press.current = moved
      const [first] = moved.pointers
      if (!moved.dragging) {
        if (!pastDragThreshold(first.from, first.at)) {
          return false
        }
        setDragging(true)
      }
      const shown = event.currentTarget.getBoundingClientRect()
      const step = pressMove(
        moved,
        (point) => drawingPoint(point, shown, drawing),
        points,
      )
      if (step && 'gesture' in step) {
        gestures.show(gestureChange(step.gesture))
      } else if (step) {
        lineMarkerMoves?.moved(step.lineMarker, step.drop, step.start)
      }
      press.current = dragFollowed(moved)
      return true
    },
    up: (event) => lift(event.pointerId),
    cancel: (event) => {
      const putBack = pressPutBack(press.current, event.pointerId)
      if (putBack) {
        lineMarkerMoves?.moved(putBack.lineMarker, putBack.start, putBack.start)
      }
      lift(event.pointerId)
    },
    cursor: dragCursor(dragging, gestures.canPan),
  }
}
