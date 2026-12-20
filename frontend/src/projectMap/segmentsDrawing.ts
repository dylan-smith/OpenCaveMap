import { useBoxSize } from '../segments/map/boxSize'
import { placedLineMarkers } from '../segments/map/lineMarkerPlace'
import { usePointerState } from '../segments/map/pointerState'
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
import { pointLabel, stationId } from './connectedPoints'
import type { connectedPoints, MapPoint } from './connectedPoints'
import type { LaidOutSegment } from './groupLayout'
import {
  joinedSegments,
  segmentLineMarkers,
  segmentPoints,
  segmentUnsurveyedLines,
} from './joinedSegments'
import type { MapStation } from './joinedSegments'
import { useSteadyFit } from './steadyFit'

// The size the drawing takes its shape from until its box has been measured.
const unmeasured = { width: 400, height: 300 }

// The project map's drawing of the segments laid out (see layOutGroups), all to one scale with north up, filling the
// box boxRef is given: fitted to it as one drawing with the segments' unsurveyed lines, keeping what it was fitted to
// until "Fit to view" (see useSteadyFit), and panned and zoomed as a segment map is, with buttons (controls), the wheel
// over the box and drags on the drawing (see useSegmentViewport and useSegmentMapDrag). segments are each segment's
// marks, placed where they are drawn, for SegmentMarks to draw, each dimmed when its id is among dimmed. stations are
// the points the connections make of the stations (see connectedPoints), each once, where it is drawn, with its label,
// and press, which reports a press on it as a click would. pointLabels are the connected points' labels. onStationClick
// reports a click or tap on a station, found as a segment map finds one, with where on the page the pointer was. svg is
// what the drawing's element takes: its ref, viewBox, cursor and pointer handlers.
export function useSegmentsDrawing(
  laidOut: LaidOutSegment[],
  { connected, pointOf }: ReturnType<typeof connectedPoints>,
  dimmed: Set<number>,
  onStationClick: (station: MapStation, at: Point) => void,
) {
  const { ref: boxRef, size } = useBoxSize<HTMLDivElement>(true)
  const { width, height } = size ?? unmeasured
  const box = { width, height, margin: drawingMargin }
  const joined = joinedSegments(laidOut)
  const fit = useSteadyFit(
    { positions: joined.positions, lines: joined.lines },
    box,
  )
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
        dimmed: dimmed.has(segment.id),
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
  // Every point once, by its first station, where it is drawn, with its label and whether it is dimmed.
  const drawnAt = ({ segment, station }: MapStation) =>
    segments[laidOut.findIndex((item) => item.segment.id === segment.id)]
      .points[station]
  const stationPoints = laidOut.flatMap(({ segment }) =>
    segment.stations.flatMap((_, station) => {
      const point: MapPoint = pointOf({ segment, station })
      const first = point.stations[0]
      return first.segment.id === segment.id && first.station === station
        ? [
            {
              key: stationId(first),
              label: pointLabel(point),
              at: drawnAt(first),
              dimmed: dimmed.has(segment.id),
              press: (at: Point) => onStationClick(first, at),
            },
          ]
        : []
    }),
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
    stations: stationPoints,
    // Each connected point's label, beside where it is drawn.
    pointLabels: connected.map((point) => ({
      key: stationId(point.stations[0]),
      text: pointLabel(point),
      at: drawnAt(point.stations[0]),
    })),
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
