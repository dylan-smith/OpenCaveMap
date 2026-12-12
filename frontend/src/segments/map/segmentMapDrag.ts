import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { dragAnchor, dragCursor, holdsPrimary, startsDrag } from './drag'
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

// Pans a segment map's viewport by dragging it with the primary mouse button, from the view shown as the button went
// down by the distance the pointer has moved since, once it is past the drag threshold (see viewport). Once something
// else changes the view, it starts again from there and from where the pointer next moves to (see dragAnchor). The drawing captures the pointer, so a drag
// carries on outside it until the button is released, or the capture lost. Null where nothing pans.
export function useSegmentMapDrag(
  panning: ViewportPanning | null,
  drawing: { width: number; height: number },
): SegmentMapDrag | null {
  const press = useRef<DragPress | null>(null)
  const [dragging, setDragging] = useState(false)

  if (panning === null) {
    return null
  }
  const pressed = (event: PointerEvent) =>
    press.current !== null && press.current.pointerId === event.pointerId
      ? press.current
      : null
  const end = (event: PointerEvent) => {
    if (pressed(event) === null) {
      return
    }
    press.current = null
    setDragging(false)
  }
  return {
    down: (event) => {
      if (!startsDrag(panning.enabled, event.pointerType, event.button)) {
        return
      }
      press.current = {
        pointerId: event.pointerId,
        from: pagePoint(event),
        view: panning.view,
        set: panning.view,
        dragging: false,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    move: (event) => {
      const held = pressed(event)
      if (held === null) {
        return false
      }
      // Without the primary button, as when it is released while another is still held and no pointerup comes.
      if (!holdsPrimary(event.buttons)) {
        end(event)
        return false
      }
      const to = pagePoint(event)
      const current = dragAnchor(held, panning.view, to)
      press.current = current
      if (!current.dragging) {
        if (!pastDragThreshold(current.from, to)) {
          return false
        }
        current.dragging = true
        setDragging(true)
      }
      const shown = event.currentTarget.getBoundingClientRect()
      const from = drawingPoint(current.from, shown, drawing)
      const now = drawingPoint(to, shown, drawing)
      if (from !== null && now !== null) {
        // Shown at once, so the next move's view is the one this one set.
        flushSync(() => {
          current.set = panning.pan(current.view, {
            x: now.x - from.x,
            y: now.y - from.y,
          })
        })
      }
      return true
    },
    up: end,
    cursor: dragCursor(dragging, panning.enabled),
  }
}
