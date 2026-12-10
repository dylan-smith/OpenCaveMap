import { useRef } from 'react'
import type { PointerEvent } from 'react'
import { drawingPoint, pointerTarget } from './pointerTarget'
import type { SegmentMapHighlight } from './SegmentMap'
import type { Point } from './stationPositions'

function sameTarget(
  a: SegmentMapHighlight | undefined,
  b: SegmentMapHighlight | undefined,
) {
  return JSON.stringify(a) === JSON.stringify(b)
}

// Reports the station or shot the pointer is over on a segment map (see pointerTarget), from one handler on the whole
// drawing: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or leaves the drawing. A
// touch has no pointer that rests over anything, so it reports nothing. With no callbacks the drawing gets no handlers.
export function useSegmentMapPointer(
  points: Point[],
  drawing: { width: number; height: number },
  onHover?: (target: SegmentMapHighlight) => void,
  onHoverEnd?: () => void,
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

  if (onHover === undefined && onHoverEnd === undefined) {
    return {}
  }
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (event.pointerType === 'touch') {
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
  }
}
