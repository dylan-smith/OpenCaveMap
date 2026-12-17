import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { grabbedArrow } from './arrowDrag'
import type { DraggableArrow } from './arrowDrag'
import {
  clickedTarget,
  drawingPoint,
  hovers,
  pagePoint,
  pointerTarget,
  sameTarget,
} from './pointerTarget'
import type { SegmentMapTarget } from './pointerTarget'
import type { SegmentMapDrag } from './segmentMapDrag'
import { shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// Where a pointer that hovers rests on the drawing, in pixels on the page, while it is over it and not dragging.
type Resting = { element: SVGSVGElement; at: Point }

// What a segment map reports of the pointer on it (see useSegmentMapPointer).
export type SegmentMapPointerCallbacks = {
  onHover?: (target: SegmentMapTarget) => void
  onHoverEnd?: () => void
  onStationClick?: (station: number, at: Point) => void
  onShotClick?: (shot: number, at: Point, fraction: number) => void
  onArrowClick?: (arrow: string, at: Point) => void
}

// Reports the arrow, station or shot the pointer is over on a segment map (see pointerTarget), from one handler on the
// whole drawing: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or leaves the
// drawing. arrows are those the pointer can be over, in the order drawn, and none leaves the pointer to the stations and
// shots under them. A touch reports nothing (see hovers). As the stations move under a pointer that rests on the
// drawing, as they do in a zoom's transition, what is under it is found again each time they are drawn. With a drag
// (see useSegmentMapDrag) the drawing passes its presses to it as well, each with the arrow it takes, if any, and
// reports hover's end as a drag starts and nothing during it, so no tooltip shows while an arrow is dragged, until the
// pointer next moves after it. A click or tap is found as hover finds it (see
// clickedTarget): onArrowClick reports one on an arrow, and onStationClick one on a station, each with where on the page
// the pointer was, and onShotClick one on a shot, with where the pointer was and the fraction along the shot nearest it
// (see shotFraction). A touch reports them too, though it doesn't hover. With no callbacks and no drag the drawing gets
// no handlers.
export function useSegmentMapPointer(
  points: Point[],
  arrows: DraggableArrow[],
  drawing: { width: number; height: number },
  drag: SegmentMapDrag | null,
  {
    onHover,
    onHoverEnd,
    onStationClick,
    onShotClick,
    onArrowClick,
  }: SegmentMapPointerCallbacks,
) {
  const current = useRef<SegmentMapTarget | undefined>(undefined)
  const resting = useRef<Resting | null>(null)
  // Whether the gesture the next click ends has dragged the drawing. Only a pointer that starts a new gesture clears it,
  // so a finger the drag leaves out doesn't turn the end of a drag into a click.
  const dragged = useRef(false)

  function report(target: SegmentMapTarget | undefined) {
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
    return pointer === null ? undefined : pointerTarget(pointer, points, arrows)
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

  const clicks =
    onStationClick !== undefined ||
    onShotClick !== undefined ||
    onArrowClick !== undefined
  if (onHover === undefined && onHoverEnd === undefined && !drag && !clicks) {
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
        at: pagePoint(event),
      }
      reportAt(resting.current)
    },
    onPointerLeave: () => {
      resting.current = null
      report(undefined)
    },
    ...(clicks && {
      onClick: (event: MouseEvent<SVGSVGElement>) => {
        const at = pagePoint(event)
        const pointer = pointerAt({ element: event.currentTarget, at })
        const target = clickedTarget(
          pointer === null ? undefined : pointerTarget(pointer, points, arrows),
          dragged.current,
        )
        if (pointer === null || target === null) {
          return
        }
        if ('arrow' in target) {
          onArrowClick?.(target.arrow, at)
        } else if ('station' in target) {
          onStationClick?.(target.station, at)
        } else {
          onShotClick?.(
            target.shot,
            at,
            shotFraction(pointer, points[target.shot], points[target.shot + 1]),
          )
        }
      },
    }),
    ...(drag && {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        const pointer = pointerAt({
          element: event.currentTarget,
          at: pagePoint(event),
        })
        if (drag.down(event, grabbedArrow(pointer, points, arrows))) {
          dragged.current = false
        }
      },
      onPointerUp: drag.up,
      onPointerCancel: drag.cancel,
      // Only the drawing's own loss: a touch is captured by the dot or line it lands on, which loses it to the drawing.
      onLostPointerCapture: (event: PointerEvent<SVGSVGElement>) => {
        if (event.target === event.currentTarget) {
          drag.cancel(event)
        }
      },
    }),
  }
}
