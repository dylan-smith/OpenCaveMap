import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { drawingPoint } from './pointerTarget'
import type { ViewportPanning } from './segmentViewport'
import type { Point } from './stationPositions'
import { pastDragThreshold } from './viewport'
import type { Viewport } from './viewport'

// The pointer whose button is down on the drawing: where it went down, in pixels on the page, the view shown then, and
// whether it has moved far enough to be a drag.
type Press = {
  pointerId: number
  from: Point
  view: Viewport
  dragging: boolean
}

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
// down by the distance the pointer has moved since, once it is past the drag threshold (see viewport). The drawing
// captures the pointer, so a drag carries on outside it until the button is released. Null where nothing pans.
export function useSegmentMapDrag(
  panning: ViewportPanning | null,
  drawing: { width: number; height: number },
): SegmentMapDrag | null {
  const press = useRef<Press | null>(null)
  const [dragging, setDragging] = useState(false)

  if (panning === null) {
    return null
  }
  const pressed = (event: PointerEvent) =>
    press.current !== null && press.current.pointerId === event.pointerId
      ? press.current
      : null
  return {
    down: (event) => {
      if (
        !panning.enabled ||
        event.pointerType !== 'mouse' ||
        event.button !== 0
      ) {
        return
      }
      press.current = {
        pointerId: event.pointerId,
        from: pagePoint(event),
        view: panning.view,
        dragging: false,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    move: (event) => {
      const current = pressed(event)
      const to = pagePoint(event)
      if (current === null) {
        return false
      }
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
        panning.pan(current.view, { x: now.x - from.x, y: now.y - from.y })
      }
      return true
    },
    up: (event) => {
      if (pressed(event) === null) {
        return
      }
      press.current = null
      setDragging(false)
    },
    cursor: dragging ? 'grabbing' : panning.enabled ? 'grab' : undefined,
  }
}
