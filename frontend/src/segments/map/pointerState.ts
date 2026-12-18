import { useCallback, useRef } from 'react'
import { sameTarget } from './pointerTarget'
import type { SegmentMapTarget } from './pointerTarget'
import type { Point } from './stationPositions'

// Where a pointer that hovers rests on the drawing, in pixels on the page, while it is over it and not dragging.
export type Resting = { element: SVGSVGElement; at: Point }

// What a segment map's pointer handlers share, whichever set of them the drawing has (see useSegmentMapPointer and
// usePlacingPointer), so a gesture one set starts is ended rightly by the other. report reports the target the pointer
// is over, through onHover as it comes over one and onHoverEnd as it leaves it for nothing, and a target that hasn't
// changed reports nothing. restingRef is where a pointer that hovers rests (see Resting), or null, which letGo sets.
// draggedRef is whether the gesture the next click ends has dragged the drawing, or otherwise picks nothing.
export function usePointerState({
  onHover,
  onHoverEnd,
}: {
  onHover?: (target: SegmentMapTarget) => void
  onHoverEnd?: () => void
}) {
  const current = useRef<SegmentMapTarget | undefined>(undefined)
  const restingRef = useRef<Resting | null>(null)
  const draggedRef = useRef(false)
  // Lets go of a pointer resting on the drawing, so nothing is found under it until it next moves. The same function
  // on every drawing.
  const letGo = useCallback(() => {
    restingRef.current = null
  }, [])

  return {
    report: (target: SegmentMapTarget | undefined) => {
      if (sameTarget(target, current.current)) {
        return
      }
      current.current = target
      if (target === undefined) {
        onHoverEnd?.()
      } else {
        onHover?.(target)
      }
    },
    restingRef,
    letGo,
    draggedRef,
  }
}

export type PointerState = ReturnType<typeof usePointerState>
