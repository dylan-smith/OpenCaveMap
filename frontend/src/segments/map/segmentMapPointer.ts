import { useEffect } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import type { DraggableLineMarker } from './lineMarkerDrag'
import { grabbed } from './mapPress'
import {
  byTarget,
  clickedTarget,
  drawingPoint,
  hovers,
  pagePoint,
  pointerTarget,
} from './pointerTarget'
import type { SegmentMapTarget, StationLabelAt } from './pointerTarget'
import type { PointerState, Resting } from './pointerState'
import type { SegmentMapDrag } from './segmentMapDrag'
import { shotFraction } from './shotFraction'
import type { Point } from './stationPositions'
import type { DraggableUnsurveyedLine } from './unsurveyedLineDrag'

// What a segment map reports of the pointer on it (see useSegmentMapPointer).
export type SegmentMapPointerCallbacks = {
  onHover?: (target: SegmentMapTarget) => void
  onHoverEnd?: () => void
  onStationClick?: (station: number, at: Point) => void
  onShotClick?: (shot: number, at: Point, fraction: number) => void
  onLineMarkerClick?: (lineMarker: string, at: Point) => void
  onUnsurveyedLineClick?: (line: string, at: Point) => void
  onEmptyClick?: (at: Point) => void
}

// What the pointer can be over on a segment map besides its stations and shots, in the order drawn (see
// pointerTarget): the line markers and the unsurveyed lines, each of which a drag can take. stationLabels are the labels
// beside stations, each part of its station. segmentStarts is where each segment's stations start among the points, on
// a drawing of several.
export type SegmentMapItems = {
  lineMarkers: DraggableLineMarker[]
  unsurveyedLines: DraggableUnsurveyedLine[]
  stationLabels: StationLabelAt[]
  segmentStarts?: number[]
}

// Reports the line marker, unsurveyed line, station or shot the pointer is over on a segment map (see pointerTarget),
// from one handler on the whole drawing, through state's report (see usePointerState), which onHover and onHoverEnd
// are given to as well: onHover as the pointer comes over one, and onHoverEnd as it leaves it for nothing or leaves
// the drawing. items are the line markers and unsurveyed lines the pointer can be over, and none leaves the pointer to
// the stations and shots under them. They are found for hover always, but line markers for a click or a press only
// with onLineMarkerClick, and unsurveyed lines only with onUnsurveyedLineClick, so where they take no click one
// doesn't keep a click from the station or shot under it. A touch reports nothing (see hovers). As the stations move
// under a pointer that rests on the drawing, as they do in a zoom's transition, what is under it is found again each
// time they are drawn. With a drag (see useSegmentMapDrag) the drawing passes its presses to it as well, each with the
// line marker or unsurveyed line it takes, if any (see grabbed), and reports hover's end as a drag starts, so no
// tooltip shows while it drags, until the pointer next moves after it. During a drag of an unsurveyed line it reports
// the shot the drag highlights as hover, and hover's end as it ends. A click or tap is found as hover finds it (see
// clickedTarget): onLineMarkerClick reports one on a line marker, onUnsurveyedLineClick one on an unsurveyed line, and
// onStationClick one on a station, each with where on the page the pointer was, and onShotClick one on a shot, with
// where the pointer was and the fraction along the shot nearest it (see shotFraction), and onEmptyClick one on the
// drawing's empty space, with where the pointer was. A touch reports them too, though it doesn't hover. With no
// callbacks and no drag the drawing gets no handlers.
export function useSegmentMapPointer(
  points: Point[],
  {
    lineMarkers,
    unsurveyedLines,
    stationLabels,
    segmentStarts,
  }: SegmentMapItems,
  drawing: { width: number; height: number },
  drag: SegmentMapDrag | null,
  {
    onHover,
    onHoverEnd,
    onStationClick,
    onShotClick,
    onLineMarkerClick,
    onUnsurveyedLineClick,
    onEmptyClick,
  }: SegmentMapPointerCallbacks,
  { report, restingRef, draggedRef }: PointerState,
) {
  const clickableLineMarkers =
    onLineMarkerClick === undefined ? [] : lineMarkers
  const clickableLines =
    onUnsurveyedLineClick === undefined ? [] : unsurveyedLines

  function pointerAt({ element, at }: Resting) {
    return drawingPoint(at, element.getBoundingClientRect(), drawing)
  }

  function targetAt(resting: Resting) {
    const pointer = pointerAt(resting)
    return pointer === null
      ? undefined
      : pointerTarget(
          pointer,
          points,
          lineMarkers,
          unsurveyedLines,
          stationLabels,
          segmentStarts,
        )
  }

  function reportAt(resting: Resting) {
    report(targetAt(resting))
  }

  // As a pointer of a drag is lifted or cancelled: the shot a drag of an unsurveyed line highlighted is no longer
  // highlighted, and hover is found again as the pointer next moves.
  function endDragHighlight() {
    if (draggedRef.current) {
      report(undefined)
    }
  }

  // After each drawing, as the points may have moved under the pointer. A target that hasn't changed reports nothing.
  useEffect(() => {
    if (restingRef.current !== null) {
      reportAt(restingRef.current)
    }
  })

  const clicks =
    onStationClick !== undefined ||
    onShotClick !== undefined ||
    onLineMarkerClick !== undefined ||
    onUnsurveyedLineClick !== undefined ||
    onEmptyClick !== undefined
  if (onHover === undefined && onHoverEnd === undefined && !drag && !clicks) {
    return {}
  }
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const step = drag?.move(event)
      if (step) {
        draggedRef.current = true
        restingRef.current = null
        report(step.highlight)
        return
      }
      if (!hovers(event.pointerType)) {
        return
      }
      restingRef.current = {
        element: event.currentTarget,
        at: pagePoint(event),
      }
      reportAt(restingRef.current)
    },
    onPointerLeave: () => {
      restingRef.current = null
      report(undefined)
    },
    ...(clicks && {
      onClick: (event: MouseEvent<SVGSVGElement>) => {
        const at = pagePoint(event)
        const pointer = pointerAt({ element: event.currentTarget, at })
        const target = clickedTarget(
          pointer === null
            ? undefined
            : pointerTarget(
                pointer,
                points,
                clickableLineMarkers,
                clickableLines,
                stationLabels,
                segmentStarts,
              ),
          draggedRef.current,
        )
        if (pointer === null || target === null) {
          return
        }
        byTarget(target, {
          station: (station) => onStationClick?.(station, at),
          shot: (shot) =>
            onShotClick?.(
              shot,
              at,
              shotFraction(pointer, points[shot], points[shot + 1]),
            ),
          lineMarker: (lineMarker) => onLineMarkerClick?.(lineMarker, at),
          unsurveyedLine: (line) => onUnsurveyedLineClick?.(line, at),
          empty: () => onEmptyClick?.(at),
        })
      },
    }),
    ...(drag && {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        const pointer = pointerAt({
          element: event.currentTarget,
          at: pagePoint(event),
        })
        if (
          drag.down(
            event,
            grabbed(pointer, points, clickableLineMarkers, clickableLines),
          )
        ) {
          draggedRef.current = false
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
