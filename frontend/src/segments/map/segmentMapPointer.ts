import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import type { DraggableArrow } from './arrowDrag'
import { grabbed } from './mapPress'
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
import type { DraggableUnsurveyedLine } from './unsurveyedLineDrag'
import type { PlacingPointer } from './unsurveyedLinePlacing'

// Where a pointer that hovers rests on the drawing, in pixels on the page, while it is over it and not dragging.
type Resting = { element: SVGSVGElement; at: Point }

// What a segment map reports of the pointer on it (see useSegmentMapPointer).
export type SegmentMapPointerCallbacks = {
  onHover?: (target: SegmentMapTarget) => void
  onHoverEnd?: () => void
  onStationClick?: (station: number, at: Point) => void
  onShotClick?: (shot: number, at: Point, fraction: number) => void
  onArrowClick?: (arrow: string, at: Point) => void
  onUnsurveyedLineClick?: (line: string, at: Point) => void
}

// What the pointer can be over on a segment map besides its stations and shots, in the order drawn (see pointerTarget):
// the arrows and the unsurveyed lines, each of which a drag can take.
export type SegmentMapItems = {
  arrows: DraggableArrow[]
  unsurveyedLines: DraggableUnsurveyedLine[]
}

// Reports the arrow, unsurveyed line, station or shot the pointer is over on a segment map (see pointerTarget), from
// one handler on the whole drawing: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or
// leaves the drawing. items are the arrows and unsurveyed lines the pointer can be over, and none leaves the pointer to
// the stations and shots under them. A touch reports nothing (see hovers). As the stations move under a pointer that rests on the
// drawing, as they do in a zoom's transition, what is under it is found again each time they are drawn. With a drag
// (see useSegmentMapDrag) the drawing passes its presses to it as well, each with the arrow or unsurveyed line it
// takes, if any (see grabbed), and reports hover's end as a drag starts, so no tooltip shows while it drags, until the
// pointer next moves after it. During a drag of an unsurveyed line it reports the shot the drag highlights as hover,
// and hover's end as the drag ends. A click or tap is found as hover finds it (see
// clickedTarget): onArrowClick reports one on an arrow, onUnsurveyedLineClick one on an unsurveyed line, and
// onStationClick one on a station, each with where on the page the pointer was, and onShotClick one on a shot, with where the pointer was and the fraction along the shot nearest it
// (see shotFraction). A touch reports them too, though it doesn't hover. With no callbacks and no drag the drawing gets
// no handlers. While an unsurveyed line is being placed, given placing, the pointer places it instead (see
// PlacingPointer), reporting the shot placing highlights as hover, and nothing pans or is clicked.
export function useSegmentMapPointer(
  points: Point[],
  { arrows, unsurveyedLines }: SegmentMapItems,
  drawing: { width: number; height: number },
  drag: SegmentMapDrag | null,
  {
    onHover,
    onHoverEnd,
    onStationClick,
    onShotClick,
    onArrowClick,
    onUnsurveyedLineClick,
  }: SegmentMapPointerCallbacks,
  placing: PlacingPointer | null = null,
) {
  const current = useRef<SegmentMapTarget | undefined>(undefined)
  const resting = useRef<Resting | null>(null)
  // Whether the gesture the next click ends has dragged the drawing. Only a pointer that starts a new gesture clears it,
  // so a finger the drag leaves out doesn't turn the end of a drag into a click.
  const dragged = useRef(false)
  // The finger that is placing an unsurveyed line, from its press to its lift, or null.
  const placingFinger = useRef<number | null>(null)
  const isPlacing = placing !== null

  useEffect(() => {
    if (!isPlacing) {
      placingFinger.current = null
    }
  }, [isPlacing])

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
    if (pointer === null) {
      return undefined
    }
    return placing
      ? placing.target(pointer)
      : pointerTarget(pointer, points, arrows, unsurveyedLines)
  }

  function reportAt(resting: Resting) {
    report(targetAt(resting))
  }

  // As a pointer of a drag is lifted or cancelled: the shot a drag of an unsurveyed line highlighted is no longer
  // highlighted, and hover is found again as the pointer next moves.
  function endDragHighlight() {
    if (dragged.current) {
      report(undefined)
    }
  }

  // After each drawing, as the points may have moved under the pointer. A target that hasn't changed reports nothing.
  useEffect(() => {
    if (resting.current !== null) {
      reportAt(resting.current)
    }
  })

  // While placing, a mouse or pen places with its moves and a click, and a finger with a press, its slide and its lift.
  // A second finger is left out. A finger's lift places, so the click that follows it, then or once placing has ended,
  // picks nothing. Pressed or not, nothing pans.
  if (placing) {
    const moveTo = (pointer: Point | null) => {
      placing.move(pointer)
      report(pointer === null ? undefined : placing.target(pointer))
    }
    const at = (event: MouseEvent<SVGSVGElement>) =>
      pointerAt({ element: event.currentTarget, at: pagePoint(event) })
    return {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        dragged.current = !hovers(event.pointerType)
        if (hovers(event.pointerType) || placingFinger.current !== null) {
          return
        }
        placingFinger.current = event.pointerId
        moveTo(at(event))
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        if (hovers(event.pointerType)) {
          resting.current = {
            element: event.currentTarget,
            at: pagePoint(event),
          }
        } else if (placingFinger.current !== event.pointerId) {
          return
        }
        moveTo(at(event))
      },
      onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
        if (placingFinger.current !== event.pointerId) {
          return
        }
        placingFinger.current = null
        const pointer = at(event)
        if (pointer !== null) {
          placing.commit(pointer)
        }
        report(undefined)
      },
      onPointerCancel: (event: PointerEvent<SVGSVGElement>) => {
        if (placingFinger.current === event.pointerId) {
          placingFinger.current = null
          moveTo(null)
        }
      },
      onPointerLeave: () => {
        resting.current = null
        moveTo(null)
      },
      onClick: (event: MouseEvent<SVGSVGElement>) => {
        const pointer = at(event)
        if (!dragged.current && pointer !== null) {
          placing.commit(pointer)
        }
      },
    }
  }

  const clicks =
    onStationClick !== undefined ||
    onShotClick !== undefined ||
    onArrowClick !== undefined ||
    onUnsurveyedLineClick !== undefined
  if (onHover === undefined && onHoverEnd === undefined && !drag && !clicks) {
    return {}
  }
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const step = drag?.move(event)
      if (step) {
        dragged.current = true
        resting.current = null
        report(step.highlight)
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
          pointer === null
            ? undefined
            : pointerTarget(pointer, points, arrows, unsurveyedLines),
          dragged.current,
        )
        if (pointer === null || target === null) {
          return
        }
        if ('arrow' in target) {
          onArrowClick?.(target.arrow, at)
        } else if ('unsurveyedLine' in target) {
          onUnsurveyedLineClick?.(target.unsurveyedLine, at)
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
        if (
          drag.down(event, grabbed(pointer, points, arrows, unsurveyedLines))
        ) {
          dragged.current = false
        }
      },
      onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
        drag.up(event)
        endDragHighlight()
      },
      onPointerCancel: (event: PointerEvent<SVGSVGElement>) => {
        drag.cancel(event)
        endDragHighlight()
      },
      // Only the drawing's own loss: a touch is captured by the dot or line it lands on, which loses it to the drawing.
      onLostPointerCapture: (event: PointerEvent<SVGSVGElement>) => {
        if (event.target === event.currentTarget) {
          drag.cancel(event)
          endDragHighlight()
        }
      },
    }),
  }
}
