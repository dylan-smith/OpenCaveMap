import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { drawingPoint } from './pointerTarget'
import type { ViewportPanning } from './segmentViewport'
import type { Point } from './stationPositions'
import { pastDragThreshold } from './viewport'
import type { Viewport } from './viewport'

// A pointer down on the drawing: where it was on the page as the gesture began, or began again, and where it is now.
type Down = { from: Point; at: Point }

// The gesture under way: one mouse or pen pointer, or one or two fingers, by id; the view shown as it began and the last
// one it showed; and whether it has moved far enough to be a drag. As a finger lands or lifts the gesture begins again
// from the view it shows, so it carries on without a jump.
type Gesture = {
  touch: boolean
  pointers: Map<number, Down>
  view: Viewport
  shown: Viewport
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

// Whether a pointer presses to drag: the primary button of a mouse or pen, where the view can be panned.
function pressesToDrag(event: PointerEvent, panning: ViewportPanning) {
  return (
    (event.pointerType === 'mouse' || event.pointerType === 'pen') &&
    event.button === 0 &&
    panning.enabled
  )
}

// Begins the gesture again from the view it shows, with each pointer from where it is.
function beginAgain(gesture: Gesture) {
  gesture.view = gesture.shown
  for (const down of gesture.pointers.values()) {
    down.from = down.at
  }
}

// Pans and zooms a segment map's viewport by a gesture on it, from the view shown as the gesture began. A drag with the
// primary mouse or pen button, or one finger, pans it by the distance moved once past the drag threshold (see
// viewport), and two fingers pan and zoom it together (see twoFingerView). A third finger is ignored. Fingers are
// followed at the fitted view too, where only two of them can change it. The drawing captures each pointer, so a
// gesture carries on outside it until the pointers are lifted. Null where nothing pans.
export function useSegmentMapDrag(
  panning: ViewportPanning | null,
  drawing: { width: number; height: number },
): SegmentMapDrag | null {
  const gesture = useRef<Gesture | null>(null)
  const [dragging, setDragging] = useState(false)

  if (panning === null) {
    return null
  }
  const startDragging = (current: Gesture) => {
    current.dragging = true
    setDragging(true)
  }
  return {
    down: (event) => {
      const touch = event.pointerType === 'touch'
      const down = { from: pagePoint(event), at: pagePoint(event) }
      const current = gesture.current
      if (current === null) {
        if (!touch && !pressesToDrag(event, panning)) {
          return
        }
        gesture.current = {
          touch,
          pointers: new Map([[event.pointerId, down]]),
          view: panning.view,
          shown: panning.view,
          dragging: false,
        }
      } else if (touch && current.touch && current.pointers.size === 1) {
        beginAgain(current)
        current.pointers.set(event.pointerId, down)
        startDragging(current)
      } else {
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    move: (event) => {
      const current = gesture.current
      const moving = current?.pointers.get(event.pointerId)
      if (current === null || moving === undefined) {
        return false
      }
      moving.at = pagePoint(event)
      if (!current.dragging) {
        if (!pastDragThreshold(moving.from, moving.at)) {
          return false
        }
        startDragging(current)
      }
      const shown = event.currentTarget.getBoundingClientRect()
      const [first, second] = [...current.pointers.values()].map((down) => ({
        from: drawingPoint(down.from, shown, drawing),
        at: drawingPoint(down.at, shown, drawing),
      }))
      if (first.from === null || first.at === null) {
        return true
      }
      if (second === undefined) {
        current.shown = panning.pan(current.view, {
          x: first.at.x - first.from.x,
          y: first.at.y - first.from.y,
        })
      } else if (second.from !== null && second.at !== null) {
        current.shown = panning.pinch(
          current.view,
          [first.from, second.from],
          [first.at, second.at],
        )
      }
      return true
    },
    up: (event) => {
      const current = gesture.current
      if (current === null || !current.pointers.delete(event.pointerId)) {
        return
      }
      if (current.pointers.size === 0) {
        gesture.current = null
        setDragging(false)
      } else {
        beginAgain(current)
      }
    },
    cursor: dragging ? 'grabbing' : panning.enabled ? 'grab' : undefined,
  }
}
