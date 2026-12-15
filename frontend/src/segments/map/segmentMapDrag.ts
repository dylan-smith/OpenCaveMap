import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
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
import { pastDragThreshold } from './viewport'

// A drag on a segment map, for useSegmentMapPointer to call from the drawing's handlers. move says whether the move is
// part of a drag, which the pointer then isn't hovering. cursor is the drawing's, or undefined for the default.
export type SegmentMapDrag = {
  down: (event: PointerEvent<SVGSVGElement>) => void
  move: (event: PointerEvent<SVGSVGElement>) => boolean
  up: (event: PointerEvent<SVGSVGElement>) => void
  cursor: 'grab' | 'grabbing' | undefined
}

function pagePoint(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY }
}

// Pans and zooms a segment map's viewport by a drag on it (see drag), move by move from the view shown, through
// gestures.show. The primary mouse or pen button, or one finger, pans it by the distance moved once past the drag
// threshold (see viewport), and two fingers pan and zoom it together (see twoFingerView). The drawing captures each
// pointer, so a drag carries on outside it until the pointer is lifted or the capture lost. Null where nothing pans.
export function useSegmentMapDrag(
  gestures: ViewportGestures | null,
  drawing: { width: number; height: number },
): SegmentMapDrag | null {
  const press = useRef<DragPress | null>(null)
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
    down: (event) => {
      const next = dragDown(
        press.current,
        gestures.canPan,
        event,
        pagePoint(event),
      )
      if (next === null) {
        return
      }
      press.current = next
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
      const gesture = dragGesture(moved, (point) =>
        drawingPoint(point, shown, drawing),
      )
      if (gesture !== null) {
        gestures.show(gestureChange(gesture))
      }
      press.current = dragFollowed(moved)
      return true
    },
    up: (event) => lift(event.pointerId),
    cursor: dragCursor(dragging, gestures.canPan),
  }
}
