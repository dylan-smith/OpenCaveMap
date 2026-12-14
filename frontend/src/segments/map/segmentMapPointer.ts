import { useRef } from 'react'
import type { PointerEvent } from 'react'
import {
  drawingPoint,
  hovers,
  pointerTarget,
  sameTarget,
} from './pointerTarget'
import type { SegmentMapDrag } from './segmentMapDrag'
import type { SegmentMapHighlight } from './SegmentMap'
import type { Point } from './stationPositions'

// Reports the station or shot the pointer is over on a segment map (see pointerTarget), from one handler on the whole
// drawing: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or leaves the drawing. A
// touch reports nothing (see hovers). With a drag (see useSegmentMapDrag) the drawing passes its presses to it as well,
// and reports hover's end as a drag starts and nothing during it, until the pointer next moves after it. With no
// callbacks and no drag the drawing gets no handlers.
export function useSegmentMapPointer(
  points: Point[],
  drawing: { width: number; height: number },
  onHover?: (target: SegmentMapHighlight) => void,
  onHoverEnd?: () => void,
  drag?: SegmentMapDrag | null,
) {
  const current = useRef<SegmentMapHighlight | undefined>(undefined)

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

  if (onHover === undefined && onHoverEnd === undefined && !drag) {
    return {}
  }
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (drag?.move(event)) {
        report(undefined)
        return
      }
      if (!hovers(event.pointerType)) {
        return
      }
      const pointer = drawingPoint(
        { x: event.clientX, y: event.clientY },
        event.currentTarget.getBoundingClientRect(),
        drawing,
      )
      report(pointer === null ? undefined : pointerTarget(pointer, points))
    },
    onPointerLeave: () => report(undefined),
    ...(drag && {
      onPointerDown: drag.down,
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
