import { useBoxSize } from '../segments/map/boxSize'
import { placedLineMarkers } from '../segments/map/lineMarkerPlace'
import { usePointerState } from '../segments/map/pointerState'
import { useSegmentFit } from '../segments/map/segmentFit'
import { useSegmentMapDrag } from '../segments/map/segmentMapDrag'
import { useSegmentMapPointer } from '../segments/map/segmentMapPointer'
import { useSegmentViewport } from '../segments/map/segmentViewport'
import {
  drawingMargin,
  placedStationLabels,
} from '../segments/map/stationLabel'
import type { Point } from '../segments/map/stationPositions'
import {
  drawingScale,
  placedUnsurveyedLines,
} from '../segments/map/unsurveyedLinePlace'
import type { LaidOutSegment } from './groupLayout'
import {
  joinedSegments,
  segmentLineMarkers,
  segmentPoints,
  segmentUnsurveyedLines,
} from './joinedSegments'
import type { MapStation } from './joinedSegments'

// The size the drawing takes its shape from until its box has been measured.
const unmeasured = { width: 400, height: 300 }

// The project map's drawing of the segments laid out (see layOutGroups), all to one scale with north up, filling the
// box boxRef is given: fitted to it as one drawing with the segments' unsurveyed lines, and panned and zoomed as a
// segment map is, with buttons (controls), the wheel over the box and drags on the drawing (see useSegmentViewport and
// useSegmentMapDrag). segments are each segment's marks, placed where they are drawn, for SegmentMarks to draw.
// onStationClick reports a click or tap on a station, found as a segment map finds one, with where on the page the
// pointer was. svg is what the drawing's element takes: its ref, viewBox, cursor and pointer handlers.
export function useSegmentsDrawing(
  laidOut: LaidOutSegment[],
  onStationClick: (station: MapStation, at: Point) => void,
) {
  const { ref: boxRef, size } = useBoxSize<HTMLDivElement>(true)
  const { width, height } = size ?? unmeasured
  const box = { width, height, margin: drawingMargin }
  const joined = joinedSegments(laidOut)
  const fit = useSegmentFit(joined.positions, joined.lines, box, true)
  const { points, controls, gestures, drawingRef } = useSegmentViewport(
    fit,
    box,
    true,
    boxRef,
  )
  const scale = drawingScale(joined.positions, points)
  const segments = segmentPoints(points, laidOut, joined.starts).map(
    (drawn, index) => {
      const { segment } = laidOut[index]
      return {
        key: segment.id,
        points: drawn,
        readings: segment,
        labels: placedStationLabels(drawn, segment, null),
        unsurveyedLines: placedUnsurveyedLines(
          drawn,
          scale,
          segmentUnsurveyedLines(segment),
        ),
        lineMarkers: placedLineMarkers(
          drawn,
          segment.shots,
          segmentLineMarkers(segment),
        ),
      }
    },
  )
  const drag = useSegmentMapDrag(gestures, { width, height }, points, scale)
  const pointerState = usePointerState({})
  const pointer = useSegmentMapPointer(
    points,
    {
      lineMarkers: [],
      unsurveyedLines: [],
      // Each label by its station's place in the run of every segment's stations, as points are.
      stationLabels: segments.flatMap(({ labels }, index) =>
        labels.map((label) => ({
          ...label,
          station: label.station + joined.starts[index],
        })),
      ),
    },
    { width, height },
    drag,
    {
      onStationClick: (index, at) => {
        const station = joined.stationAt(index)
        if (station !== null) {
          onStationClick(station, at)
        }
      },
    },
    pointerState,
  )

  return {
    boxRef,
    controls,
    segments,
    svg: {
      ref: drawingRef,
      viewBox: `0 0 ${width} ${height}`,
      style: {
        cursor: drag?.cursor,
        userSelect: 'none',
        touchAction: 'none',
      } as const,
      ...pointer,
    },
  }
}
