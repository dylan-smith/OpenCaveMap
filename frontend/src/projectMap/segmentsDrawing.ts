import { useImperativeHandle } from 'react'
import type { Ref } from 'react'
import { useBoxSize } from '../segments/map/boxSize'
import { highlightedMarks } from '../segments/map/highlightedMarks'
import { placedLineMarkers } from '../segments/map/lineMarkerPlace'
import type { SegmentMapMoves } from '../segments/map/mapPress'
import { usePlacingPointer } from '../segments/map/placingPointer'
import { usePointerState } from '../segments/map/pointerState'
import type { SegmentMapTarget } from '../segments/map/pointerTarget'
import { useSegmentMapDrag } from '../segments/map/segmentMapDrag'
import { useSegmentMapPointer } from '../segments/map/segmentMapPointer'
import { useSegmentViewport } from '../segments/map/segmentViewport'
import { drawingMargin } from '../segments/map/stationLabel'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import type { Point } from '../segments/map/stationPositions'
import {
  drawingScale,
  placedUnsurveyedLines,
} from '../segments/map/unsurveyedLinePlace'
import { useUnsurveyedLinePlacing } from '../segments/map/unsurveyedLinePlacing'
import type { UnsurveyedLinePlacingProps } from '../segments/map/unsurveyedLinePlacing'
import { spotLabel, stationId, stationSpots } from './connectedSpots'
import type { ConnectedSpots } from './connectedSpots'
import { dragShots } from './dragShots'
import type { LaidOutSegment } from './groupLayout'
import { segmentLineMarkers } from './segmentMarks'
import type { SegmentStation } from './segmentStation'
import type { SegmentTarget } from './segmentTarget'
import { spotMarks, spotStationLabels } from './spotMarks'
import { useSteadyFit } from './steadyFit'
import { viewShowing } from './viewShowing'
import { segmentPoints, wholeDrawing } from './wholeDrawing'

// The size the drawing takes its shape from until its box has been measured.
const unmeasured = { width: 400, height: 300 }

// What the project map's drawing reports of the pointer on it, as a segment map does (see useSegmentMapPointer):
// onTargetHover as it comes over a station, shot, line marker or unsurveyed line of a segment, onHoverEnd as it leaves
// it, onStationClick a click or tap on a station, with where on the page the pointer was, onItemClick one on a shot, a
// line marker or an unsurveyed line, with how far along the shot the pointer was, for a shot, and onEmptyClick one on
// the drawing's empty space. moves is what a drag of a line marker or an unsurveyed line reports to (see
// SegmentMapMoves). A line marker goes onto the nearest shot of any segment, named by its place among every segment's
// (see wholeDrawing), and an unsurveyed line only off the shots of its own segment, each by its place on that segment.
// Without onItemClick a line marker or an unsurveyed line leaves a click to the station or shot under it, and a drag
// that starts on it pans.
export type ProjectMapPointerCallbacks = {
  onTargetHover: (target: SegmentTarget) => void
  onHoverEnd: () => void
  onStationClick: (station: SegmentStation, at: Point) => void
  onItemClick?: (item: SegmentTarget, at: Point, fraction?: number) => void
  onEmptyClick?: (at: Point) => void
  moves: SegmentMapMoves
}

// What the project map's drawing places unsurveyed lines with (see UnsurveyedLinePlacingProps), and disabled, whether
// its button is disabled.
export type ProjectMapPlacing = UnsurveyedLinePlacingProps & {
  disabled: boolean
}

// What moves the project map's drawing from outside it: show brings a station or shot of a segment, given the segment's
// id, into view (see viewShowing).
export type ProjectMapView = {
  show: (segmentId: number, stationOrShot: SegmentMapHighlight) => void
}

// The project map's drawing of the segments laid out (see layOutGroups), all to one scale with north up, filling the
// box boxRef is given: fitted to it as one drawing with the segments' unsurveyed lines, keeping what it was fitted to
// until "Fit to view" (see useSteadyFit), and panned and zoomed as a segment map is, with buttons (controls), the wheel
// over the box and drags on the drawing (see useSegmentViewport and useSegmentMapDrag). segments are each segment's
// marks, placed where they are drawn, for SegmentLines and SegmentStations to draw, with each connected spot drawn
// once, with its combined marks (see spotMarks), each dimmed when its id is among dimmed, and with the station or shot
// highlights has for its id picked out. stations are the spots the connections make of the stations (see
// connectedSpots), each once, where it is drawn, with its label, and press, which reports a press on it as a click
// would. spotLabels are the connected spots' labels. The callbacks report the pointer on it (see
// ProjectMapPointerCallbacks), which finds what it is over as it does on a segment map. unsurveyedLinePlacing places an
// unsurveyed line by eye, off the nearest shot of any segment, as on a segment map (see useUnsurveyedLinePlacing):
// placingButton is its button. guideMarks is placing's guide with what it says, for PlacingGuideMarks to draw, there
// too while an unsurveyed line is dragged, or null, and hidesTooltip whether the tooltip is hidden meanwhile. viewRef is
// given what moves the drawing from outside it (see ProjectMapView). svg is what the drawing's element takes: its ref,
// viewBox, cursor and pointer handlers.
export function useSegmentsDrawing(
  laidOut: LaidOutSegment[],
  { connected, spotOf }: ConnectedSpots,
  dimmed: Set<number>,
  highlights: Map<number, SegmentMapHighlight>,
  {
    onTargetHover,
    onHoverEnd,
    onStationClick,
    onItemClick,
    onEmptyClick,
    moves,
  }: ProjectMapPointerCallbacks,
  unsurveyedLinePlacing: ProjectMapPlacing,
  viewRef: Ref<ProjectMapView>,
) {
  const { ref: boxRef, size } = useBoxSize<HTMLDivElement>(true)
  const { width, height } = size ?? unmeasured
  const box = { width, height, margin: drawingMargin }
  const whole = wholeDrawing(laidOut)
  const fit = useSteadyFit(
    { positions: whole.positions, lines: whole.lines },
    box,
  )
  const { points, controls, gestures, drawingRef, step } = useSegmentViewport(
    fit,
    box,
    true,
    boxRef,
  )
  useImperativeHandle(viewRef, () => ({
    show: (segmentId, stationOrShot) =>
      step((view, frame) =>
        viewShowing(
          view,
          frame,
          whole.stationOrShotPoints(fit.points, segmentId, stationOrShot),
        ),
      ),
  }))
  const scale = drawingScale(whole.positions, points)
  const segments = segmentPoints(points, laidOut, whole.starts).map(
    (drawn, index) => {
      const { segment } = laidOut[index]
      const highlighted = highlightedMarks(highlights.get(segment.id))
      const marks = spotMarks(segment, spotOf)
      return {
        key: segment.id,
        dimmed: dimmed.has(segment.id),
        points: drawn,
        ...marks,
        ...highlighted,
        labels: spotStationLabels(drawn, marks, highlighted.highlightedStation),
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
  const placing = useUnsurveyedLinePlacing(
    points,
    scale,
    unsurveyedLinePlacing,
    true,
    whole.starts,
  )
  const drag = useSegmentMapDrag(
    gestures,
    { width, height },
    (grab) => dragShots(points, segments, whole.starts, grab),
    scale,
    moves,
  )
  const guide = placing?.guide ?? drag?.guide ?? null
  const onHover = (hovered: SegmentMapTarget) => {
    const target = whole.targetAt(hovered)
    if (target !== null) {
      onTargetHover(target)
    }
  }
  const itemClicked =
    onItemClick &&
    ((clicked: SegmentMapTarget, at: Point, fraction?: number) => {
      const item = whole.targetAt(clicked)
      if (item !== null) {
        onItemClick(item, at, fraction)
      }
    })
  const pointerState = usePointerState({ onHover, onHoverEnd })
  const pointer = useSegmentMapPointer(
    points,
    {
      // Each on its shot by its place among every segment's, as a drag of it names the shots it goes onto.
      lineMarkers: segments.flatMap(({ lineMarkers }, index) =>
        lineMarkers.map(({ start, ...lineMarker }) => ({
          ...lineMarker,
          start: { ...start, shot: start.shot + whole.starts[index] },
        })),
      ),
      unsurveyedLines: segments.flatMap(
        ({ unsurveyedLines }) => unsurveyedLines,
      ),
      // Each label by its station's place in the list of every segment's stations, as points are.
      stationLabels: segments.flatMap(({ labels }, index) =>
        labels.map((label) => ({
          ...label,
          station: label.station + whole.starts[index],
        })),
      ),
      segmentStarts: whole.starts,
    },
    { width, height },
    drag,
    {
      onHover,
      onHoverEnd,
      onStationClick: (index, at) => {
        const station = whole.stationAt(index)
        if (station !== null) {
          onStationClick(station, at)
        }
      },
      ...(itemClicked && {
        onShotClick: (shot, at, fraction) =>
          itemClicked({ shot }, at, fraction),
        onLineMarkerClick: (lineMarker, at) => itemClicked({ lineMarker }, at),
        onUnsurveyedLineClick: (unsurveyedLine, at) =>
          itemClicked({ unsurveyedLine }, at),
      }),
      onEmptyClick,
    },
    pointerState,
  )
  const placingPointer = usePlacingPointer(
    placing?.pointer ?? null,
    { width, height },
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
    placingButton: placing?.button && {
      ...placing.button,
      enabled: placing.button.enabled && !unsurveyedLinePlacing.disabled,
    },
    guideMarks: guide && {
      guide,
      text: unsurveyedLinePlacing.guideText(guide),
    },
    hidesTooltip: placing?.hidesTooltip || guide !== null,
    svg: {
      ref: drawingRef,
      viewBox: `0 0 ${width} ${height}`,
      style: {
        cursor: placing?.cursor ?? drag?.cursor,
        userSelect: 'none',
        touchAction: 'none',
      } as const,
      ...(placingPointer ?? pointer),
    },
  }
}
