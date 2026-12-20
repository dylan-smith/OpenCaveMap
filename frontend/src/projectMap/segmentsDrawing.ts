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
import { spotLabel, stationId, stationSpots } from './connectedSpots'
import type { ConnectedSpots } from './connectedSpots'
import type { LaidOutSegment } from './groupLayout'
import { segmentLineMarkers } from './segmentMarks'
import type { SegmentStation } from './segmentStation'
import { useSteadyFit } from './steadyFit'
import { segmentPoints, wholeDrawing } from './wholeDrawing'

// The size the drawing takes its shape from until its box has been measured.
const unmeasured = { width: 400, height: 300 }

// The project map's drawing of the segments laid out (see layOutGroups), all to one scale with north up, filling the
// box boxRef is given: fitted to it as one drawing with the segments' unsurveyed lines, keeping what it was fitted to
// until "Fit to view" (see useSteadyFit), and panned and zoomed as a segment map is, with buttons (controls), the wheel
// over the box and drags on the drawing (see useSegmentViewport and useSegmentMapDrag). segments are each segment's
// marks, placed where they are drawn, for SegmentMarks to draw, each dimmed when its id is among dimmed. stations are
// the spots the connections make of the stations (see connectedSpots), each once, where it is drawn, with its label,
// and press, which reports a press on it as a click would. spotLabels are the connected spots' labels. onStationClick
// reports a click or tap on a station, found as a segment map finds one, with where on the page the pointer was. svg is
// what the drawing's element takes: its ref, viewBox, cursor and pointer handlers.
export function useSegmentsDrawing(
  laidOut: LaidOutSegment[],
  { connected, spotOf }: ConnectedSpots,
  dimmed: Set<number>,
  onStationClick: (station: SegmentStation, at: Point) => void,
) {
  const { ref: boxRef, size } = useBoxSize<HTMLDivElement>(true)
  const { width, height } = size ?? unmeasured
  const box = { width, height, margin: drawingMargin }
  const whole = wholeDrawing(laidOut)
  const fit = useSteadyFit(
    { positions: whole.positions, lines: whole.lines },
    box,
  )
  const { points, controls, gestures, drawingRef } = useSegmentViewport(
    fit,
    box,
    true,
    boxRef,
  )
  const scale = drawingScale(whole.positions, points)
  const segments = segmentPoints(points, laidOut, whole.starts).map(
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
          whole.segmentLines[index],
        ),
        lineMarkers: placedLineMarkers(
          drawn,
          segment.shots,
          segmentLineMarkers(segment),
        ),
      }
    },
  )
  const drawnAt = ({ segment, station }: SegmentStation) =>
    segments[laidOut.findIndex((item) => item.segment.id === segment.id)]
      .points[station]
  // Every spot once, where it is drawn.
  const stations = stationSpots(
    laidOut.map(({ segment }) => segment),
    spotOf,
    dimmed,
  ).map(({ station, ...spot }) => ({
    ...spot,
    at: drawnAt(station),
    press: (at: Point) => onStationClick(station, at),
  }))
  const drag = useSegmentMapDrag(gestures, { width, height }, points, scale)
  const pointerState = usePointerState({})
  const pointer = useSegmentMapPointer(
    points,
    {
      lineMarkers: [],
      unsurveyedLines: [],
      // Each label by its station's place in the list of every segment's stations, as points are.
      stationLabels: segments.flatMap(({ labels }, index) =>
        labels.map((label) => ({
          ...label,
          station: label.station + whole.starts[index],
        })),
      ),
    },
    { width, height },
    drag,
    {
      onStationClick: (index, at) => {
        const station = whole.stationAt(index)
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
    stations,
    // Each connected spot's label, beside where it is drawn.
    spotLabels: connected.map((spot) => ({
      key: stationId(spot.stations[0]),
      text: spotLabel(spot),
      at: drawnAt(spot.stations[0]),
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
