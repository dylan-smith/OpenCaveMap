import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import {
  clickedShot,
  drawingPoint,
  hovers,
  pointerTarget,
  sameTarget,
} from './pointerTarget'
import type { SegmentMapDrag } from './segmentMapDrag'
import type { SegmentMapHighlight } from './SegmentMap'
import { shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// Where a pointer that hovers rests on the drawing, in pixels on the page, while it is over it and not dragging.
type Resting = { element: SVGSVGElement; at: Point }

// Reports the station or shot the pointer is over on a segment map (see pointerTarget), from one handler on the whole
// drawing: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or leaves the drawing. A
// touch reports nothing (see hovers). As the stations move under a pointer that rests on the drawing, as they do in a
// zoom's transition, what is under it is found again each time they are drawn. With a drag (see useSegmentMapDrag) the
// drawing passes its presses to it as well, and reports hover's end as a drag starts and nothing during it, until the
// pointer next moves after it. onShotClick reports the shot a click or tap picks (see clickedShot), found as hover finds
// it, with where on the page the pointer was and the fraction along the shot nearest it (see shotFraction). A touch
// reports it too, though it doesn't hover. With no callbacks and no drag the drawing gets no handlers.
export function useSegmentMapPointer(
  points: Point[],
  drawing: { width: number; height: number },
  onHover?: (target: SegmentMapHighlight) => void,
  onHoverEnd?: () => void,
  drag?: SegmentMapDrag | null,
  onShotClick?: (shot: number, at: Point, fraction: number) => void,
) {
  const current = useRef<SegmentMapHighlight | undefined>(undefined)
  const resting = useRef<Resting | null>(null)
  // Whether the press the next click ends has dragged the drawing.
  const dragged = useRef(false)

  function report(target: SegmentMapHighlight | undefined) {
    if (sameTarget(target, current.current)) {
      return
    }
    current.current = target
    if (target === undefined) {
      onHoverEnd?.()
    } else {
      onHover?.(target)
    }
  }

  function pointerAt({ element, at }: Resting) {
    return drawingPoint(at, element.getBoundingClientRect(), drawing)
  }

  function targetAt(resting: Resting) {
    const pointer = pointerAt(resting)
    return pointer === null ? undefined : pointerTarget(pointer, points)
  }

  function reportAt(resting: Resting) {
    report(targetAt(resting))
  }

  // After each drawing, as the points may have moved under the pointer. A target that hasn't changed reports nothing.
  useEffect(() => {
    if (resting.current !== null) {
      reportAt(resting.current)
    }
  })

  if (
    onHover === undefined &&
    onHoverEnd === undefined &&
    !drag &&
    onShotClick === undefined
  ) {
    return {}
  }
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (drag?.move(event)) {
        dragged.current = true
        resting.current = null
        report(undefined)
        return
      }
      if (!hovers(event.pointerType)) {
        return
      }
      resting.current = {
        element: event.currentTarget,
        at: { x: event.clientX, y: event.clientY },
      }
      reportAt(resting.current)
    },
    onPointerLeave: () => {
      resting.current = null
      report(undefined)
    },
    ...(onShotClick && {
      onClick: (event: MouseEvent<SVGSVGElement>) => {
        const at = { x: event.clientX, y: event.clientY }
        const pointer = pointerAt({ element: event.currentTarget, at })
        const shot = clickedShot(
          pointer === null ? undefined : pointerTarget(pointer, points),
          dragged.current,
        )
        if (pointer !== null && shot !== null) {
          onShotClick(
            shot,
            at,
            shotFraction(pointer, points[shot], points[shot + 1]),
          )
        }
      },
    }),
    ...(drag && {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        dragged.current = false
        drag.down(event)
      },
      onPointerUp: drag.up,
      onPointerCancel: drag.up,
      // Only the drawing's own loss: a touch is captured by the dot or line it lands on, which loses it to the drawing.
      onLostPointerCapture: (event: PointerEvent<SVGSVGElement>) => {
        if (event.target === event.currentTarget) {
          drag.up(event)
        }
      },
    }),
  }
}
