import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  dragAnchor,
  dragCursor,
  dragDown,
  dragGesture,
  dragLifted,
  dragMoved,
  holdsPrimary,
} from './drag'
import type { DragPress } from './drag'
import { drawingPoint } from './pointerTarget'
import type { ViewportPanning } from './segmentViewport'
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

// Pans and zooms a segment map's viewport by a drag on it (see drag), from the view shown as it began. The primary
// mouse or pen button, or one finger, pans it by the distance moved once past the drag threshold (see viewport), and
// two fingers pan and zoom it together (see twoFingerView). As a finger lands or lifts, or something else changes the
// view, the drag begins again from the view shown. The drawing captures each pointer, so a drag carries on outside it until
// the pointer is lifted or the capture lost. Null where nothing pans.
export function useSegmentMapDrag(
  panning: ViewportPanning | null,
  drawing: { width: number; height: number },
): SegmentMapDrag | null {
  const press = useRef<DragPress | null>(null)
  const [dragging, setDragging] = useState(false)

  if (panning === null) {
    return null
  }
  const lift = (pointerId: number) => {
    if (press.current === null) {
      return
    }
    press.current = dragLifted(press.current, pointerId, panning.view)
    if (press.current === null) {
      setDragging(false)
    }
  }
  return {
    down: (event) => {
      const next = dragDown(
        press.current,
        panning.enabled,
        event,
        pagePoint(event),
        panning.view,
      )
      if (next === null) {
        return
      }
      press.current = next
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
      const current = dragAnchor(moved, panning.view)
      press.current = current
      const [first] = current.pointers
      if (!current.dragging) {
        if (!pastDragThreshold(first.from, first.at)) {
          return false
        }
        current.dragging = true
        setDragging(true)
      }
      const shown = event.currentTarget.getBoundingClientRect()
      const gesture = dragGesture(current, (point) =>
        drawingPoint(point, shown, drawing),
      )
      if (gesture !== null) {
        // Shown at once, so the next move's view is the one this one set.
        flushSync(() => {
          current.set =
            'pan' in gesture
              ? panning.pan(current.view, gesture.pan)
              : panning.pinch(
                  current.view,
                  gesture.pinch.from,
                  gesture.pinch.to,
                )
        })
      }
      return true
    },
    up: (event) => lift(event.pointerId),
    cursor: dragCursor(dragging, panning.enabled),
  }
}
