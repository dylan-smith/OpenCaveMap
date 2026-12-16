import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { arrowDrop, arrowPressed } from './arrowDrag'
import {
  dragCursor,
  dragDown,
  dragFollowed,
  dragGesture,
  dragLifted,
  dragMoved,
  gestureChange,
  holdsPrimary,
} from './drag'
import type { DragPress } from './drag'
import { drawingPoint } from './pointerTarget'
import type { ViewportGestures } from './segmentViewport'
import type { Point } from './stationPositions'
import { pastDragThreshold } from './viewport'

// A drag on a segment map, for useSegmentMapPointer to call from the drawing's handlers. down takes the key of the arrow
// under the pointer, or null. move says whether the move is part of a drag, which the pointer then isn't hovering.
// cursor is the drawing's, or undefined for the default.
export type SegmentMapDrag = {
  down: (event: PointerEvent<SVGSVGElement>, arrow: string | null) => void
  move: (event: PointerEvent<SVGSVGElement>) => boolean
  up: (event: PointerEvent<SVGSVGElement>) => void
  cursor: 'grab' | 'grabbing' | undefined
}

// Reports an arrow dragged to a shot, by its position along the segment, and a fraction along it.
export type ArrowMove = (arrow: string, shot: number, position: number) => void

function pagePoint(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY }
}

// Pans and zooms a segment map's viewport by a drag on it (see drag), move by move from the view shown, through
// gestures.show. The primary mouse or pen button, or one finger, pans it by the distance moved once past the drag
// threshold (see viewport), and two fingers pan and zoom it together (see twoFingerView). With onArrowMove, a press
// that starts on an arrow drags the arrow instead, at any zoom: past the threshold, each move reports it onto the shot
// nearest the pointer among points, where the stations are drawn (see arrowDrop). The drawing captures each pointer, so
// a drag carries on outside it until the pointer is lifted or the capture lost. Null where nothing pans.
export function useSegmentMapDrag(
  gestures: ViewportGestures | null,
  drawing: { width: number; height: number },
  points: Point[],
  onArrowMove?: ArrowMove,
): SegmentMapDrag | null {
  const press = useRef<DragPress | null>(null)
  // The key of the arrow the press drags, or null for one that pans.
  const arrow = useRef<string | null>(null)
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
      arrow.current = null
      gestures.hold(false)
      setDragging(false)
    }
  }
  return {
    down: (event, under) => {
      const pressed = arrowPressed(
        press.current,
        arrow.current,
        onArrowMove ? under : null,
      )
      if (pressed === null) {
        return
      }
      const next = dragDown(
        press.current,
        pressed.arrow !== null || gestures.canPan,
        event,
        pagePoint(event),
      )
      if (next === null) {
        return
      }
      press.current = next
      arrow.current = pressed.arrow
      gestures.hold(true)
      setDragging(next.dragging)
      event.currentTarget.setPointerCapture(event.pointerId)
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
      const inDrawing = (point: Point) => drawingPoint(point, shown, drawing)
      if (arrow.current === null) {
        const gesture = dragGesture(moved, inDrawing)
        if (gesture !== null) {
          gestures.show(gestureChange(gesture))
        }
      } else {
        const pointer = inDrawing(first.at)
        const drop = pointer && arrowDrop(pointer, points)
        if (drop) {
          onArrowMove?.(arrow.current, drop.shot, drop.position)
        }
      }
      press.current = dragFollowed(moved)
      return true
    },
    up: (event) => lift(event.pointerId),
    cursor: dragCursor(dragging, gestures.canPan),
  }
}
