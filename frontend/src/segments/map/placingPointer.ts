import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import type { DragPress } from './drag'
import {
  clickPlaces,
  placingDown,
  placingLifted,
  placingMove,
} from './placingPress'
import { drawingPoint, pagePoint } from './pointerTarget'
import type { PointerState } from './pointerState'
import type { Point } from './stationPositions'
import type { PlacingPointer } from './unsurveyedLinePlacing'

// The drawing's pointer handlers while an unsurveyed line is being placed, given placing (see PlacingPointer), the
// drawing's own size, and what the handlers share (see usePointerState), or null while nothing is being placed, for
// the drawing to take in place of its others (see useSegmentMapPointer). The pointer places as placingPress's rules
// say, and placing's shot is reported as hover. Nothing pans, and nothing else is clicked. As placing starts, a pointer
// resting on the drawing is let go, so the other handlers don't report what is under it meanwhile.
export function usePlacingPointer(
  placing: PlacingPointer | null,
  drawing: { width: number; height: number },
  { report, letGo, draggedRef }: PointerState,
) {
  const press = useRef<DragPress | null>(null)
  const active = placing !== null

  useEffect(() => {
    press.current = null
    if (active) {
      letGo()
    }
  }, [active, letGo])

  if (placing === null) {
    return null
  }
  const at = (event: MouseEvent<SVGSVGElement>) =>
    drawingPoint(
      pagePoint(event),
      event.currentTarget.getBoundingClientRect(),
      drawing,
    )
  const follow = (pointer: Point | null) => {
    placing.move(pointer)
    report(pointer === null ? undefined : placing.target(pointer))
  }
  const lift = (event: PointerEvent<SVGSVGElement>) => {
    const next = placingLifted(press.current, event.pointerId)
    press.current = next.press
    return next.ends
  }
  return {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      draggedRef.current = !clickPlaces(event.pointerType)
      const next = placingDown(press.current, event, pagePoint(event))
      press.current = next.press
      if (next.follows) {
        follow(at(event))
      }
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const next = placingMove(press.current, event, pagePoint(event))
      press.current = next.press
      if (next.follows) {
        follow(at(event))
      }
    },
    onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
      if (!lift(event)) {
        return
      }
      const pointer = at(event)
      if (pointer !== null) {
        placing.commit(pointer)
      }
      report(undefined)
    },
    onPointerCancel: (event: PointerEvent<SVGSVGElement>) => {
      if (lift(event)) {
        follow(null)
      }
    },
    onPointerLeave: () => follow(null),
    onClick: (event: MouseEvent<SVGSVGElement>) => {
      const pointer = at(event)
      if (!draggedRef.current && pointer !== null) {
        placing.commit(pointer)
      }
    },
  }
}
