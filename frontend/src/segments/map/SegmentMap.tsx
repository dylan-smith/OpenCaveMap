import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import { useBoxSize } from './boxSize'
import { endOfLineBar } from './endOfLineBar'
import { placedLineMarkers } from './lineMarkerPlace'
import type { MapLineMarker } from './lineMarkerPlace'
import LineMarkerShape from './LineMarkerShape'
import MapButtons from './MapButtons'
import type { SegmentMapMoves } from './mapPress'
import { usePlacingPointer } from './placingPointer'
import { usePointerState } from './pointerState'
import type { SegmentMapTarget } from './pointerTarget'
import { useSegmentMapDrag } from './segmentMapDrag'
import { useSegmentFit } from './segmentFit'
import { useSegmentMapPointer } from './segmentMapPointer'
import { useSegmentViewport } from './segmentViewport'
import { shotDashes } from './shotStroke'
import { shotDrawn, stationPositions } from './stationPositions'
import type { Point, SegmentReadings } from './stationPositions'
import {
  highlightedStationRadius,
  openWaterRadius,
  stationRadius,
} from './stationSizes'
import { drawingMargin, placedStationLabels } from './stationLabel'
import { stationTypes } from '../stationTypes'
import { drawingScale, placedUnsurveyedLines } from './unsurveyedLinePlace'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'
import { useUnsurveyedLinePlacing } from './unsurveyedLinePlacing'
import type { UnsurveyedLinePlacingProps } from './unsurveyedLinePlacing'
import UnsurveyedLineStubs from './UnsurveyedLineStubs'
import PlacingGuideMarks from './PlacingGuideMarks'

const shotWidth = 2

// A station or a shot to highlight, by its position along the segment, counting each from 0.
export type SegmentMapHighlight = { station: number } | { shot: number }

// A highlighted station or shot is drawn larger or wider as well as in another color, so it doesn't rely on color (see
// stationSizes). A highlighted shot also rings the stations at its ends, so one of no length, hidden under their dots,
// still shows.
const highlightedShotWidth = 5

// A station in open water's disc (see openWaterRadius) is a fixed light blue, not the highlight's color, and it doesn't
// change with highlight. It fits the margin the drawing keeps around the stations (see drawingMargin).
const openWaterColor = '#9fd4f5'

// An end-of-line station is a bar across its shot in place of its dot (see endOfLineBar), longer than the dot is wide and
// thicker than the shot, so it reads as the line stopping there. Highlighted, it is longer and thicker, as a dot is.
const endOfLineBarSize = { length: 16, width: 3 }
const highlightedEndOfLineBar = { length: 24, width: 5 }

// A segment map: the segment seen from above with north up, a dot for each station that can be placed and a line for
// each shot between them, dashed for a jump shot, fitted to the box with its unsurveyed lines (see useSegmentFit). An
// end-of-line station is a bar across its shot in place of its dot, and a T station has a bold "T" beside its dot (see
// stationLabel), which is part of the station for hover and clicks. A station in open water has a disc behind its dot or bar,
// under the shots and the stations. With a label it is an image of that name. Without one it is hidden from
// assistive technology, as a thumbnail beside text that already names the segment would be. lineMarkers are drawn over
// the stations, each in its type's shape on its shot in its color (see placedLineMarkers and LineMarkerShape), and one
// on a shot that isn't drawn isn't drawn either. unsurveyedLines are drawn over the shots and under the stations, each
// as a stub of one length at every zoom beside the shot it is off (see placedUnsurveyedLines). width and height are the
// drawing's own units, which set its shape: it fills the width it is given. With fill it fills its container's width
// and height instead, and takes its shape from them. highlight is a station or shot to pick out, and one that isn't
// drawn picks out nothing. Without bordered it draws no border, for a box it is in that has one of the same width, or
// for a segment map edge to edge with lines of the layout's own beside it.
// onHover and onHoverEnd report the station or shot the pointer comes over and leaves, each with a hover area wider
// than what is drawn (see useSegmentMapPointer). A segment map that reports hover shows tooltip, while there is one,
// beside the pointer, which it follows. The tooltip is hidden from assistive technology: it repeats what the screen
// around the segment map says in full. onStationClick reports a click or tap on a station, found as hover finds it,
// with where on the page the pointer was, and onShotClick one on a shot, with where the pointer was and the fraction
// along the shot nearest it, and onEmptyClick one on empty space, with where the pointer was. Hover over an unsurveyed
// line is reported, by its key, and wins over the station or shot under it, and the nearer of it and a line marker
// wins where the two overlap (see pointerTarget). Only with onUnsurveyedLineClick is a click or tap on one reported, with where on the page the
// pointer was: without it a click finds the station or shot under it. Only with onLineMarkerClick are the line markers
// reported: a click or tap on one, by its key, with where on the page the pointer was, and hover over one, which wins
// over the station or shot under it. Without it the pointer finds the stations and shots under them. With zoomable,
// moves reports a drag, at any zoom (see SegmentMapMoves): with onLineMarkerClick, one that starts on a line marker, as
// it moves the line marker onto the nearest shot, and with onUnsurveyedLineClick, one that starts on an unsurveyed
// line's start, as it moves the line, or on its far end, as it re-aims it, showing placing's guide in place of the
// tooltip (see unsurveyedLineDragged). A drag that is cancelled reports a move back to where it was. With zoomable it
// can be zoomed, with buttons in its corner outside the drawing and with the wheel over it (see useSegmentViewport):
// the stations spread apart while what is drawn, line markers included, and the hover areas, keep their size. Zoomed,
// it pans with a drag that doesn't start on what moves takes (see useSegmentMapDrag), under a grab cursor. A touch on
// it is its own and never scrolls the page: one finger pans it, or drags what it lands on, and two pan and zoom it.
// With unsurveyedLinePlacing and zoomable, an "Add unsurveyed line" button above the zoom buttons places one by eye
// (see useUnsurveyedLinePlacing), showing its guide on the drawing in place of the tooltip, and nothing pans meanwhile.
// The placing under way and the guide's text, placing or dragging, are unsurveyedLinePlacing's.
function SegmentMap({
  readings,
  lineMarkers = [],
  unsurveyedLines = [],
  label,
  width: givenWidth = 400,
  height: givenHeight = 300,
  fill = false,
  highlight,
  bordered = true,
  onHover,
  onHoverEnd,
  tooltip,
  onStationClick,
  onShotClick,
  onLineMarkerClick,
  onUnsurveyedLineClick,
  onEmptyClick,
  moves,
  unsurveyedLinePlacing,
  zoomable = false,
}: {
  readings: SegmentReadings
  lineMarkers?: MapLineMarker[]
  unsurveyedLines?: MapUnsurveyedLine[]
  label?: string
  width?: number
  height?: number
  fill?: boolean
  highlight?: SegmentMapHighlight
  bordered?: boolean
  onHover?: (target: SegmentMapTarget) => void
  onHoverEnd?: () => void
  tooltip?: string
  onStationClick?: (station: number, at: Point) => void
  onShotClick?: (shot: number, at: Point, fraction: number) => void
  onLineMarkerClick?: (lineMarker: string, at: Point) => void
  onUnsurveyedLineClick?: (line: string, at: Point) => void
  onEmptyClick?: (at: Point) => void
  moves?: SegmentMapMoves
  unsurveyedLinePlacing?: UnsurveyedLinePlacingProps
  zoomable?: boolean
}) {
  const { ref: boxRef, size: boxSize } = useBoxSize<HTMLDivElement>(fill)
  const { width, height } = boxSize ?? {
    width: givenWidth,
    height: givenHeight,
  }
  const highlightedStation =
    highlight && 'station' in highlight ? highlight.station : null
  const highlightedShot =
    highlight && 'shot' in highlight ? highlight.shot : null
  const box = { width, height, margin: drawingMargin }
  const positions = stationPositions(readings)
  const fit = useSegmentFit(positions, unsurveyedLines, box, zoomable)
  const { points, controls, gestures, drawingRef } = useSegmentViewport(
    fit,
    box,
    zoomable,
    boxRef,
  )
  const shotEnds =
    highlightedShot !== null && shotDrawn(points, highlightedShot)
      ? points.slice(highlightedShot, highlightedShot + 2)
      : []
  const drawnLineMarkers = placedLineMarkers(
    points,
    readings.shots,
    lineMarkers,
  )
  const labels = placedStationLabels(points, readings, highlightedStation)
  const scale = drawingScale(positions, points)
  const stubs = placedUnsurveyedLines(points, scale, unsurveyedLines)
  const placing = useUnsurveyedLinePlacing(
    points,
    scale,
    unsurveyedLinePlacing,
    zoomable,
  )
  const drag = useSegmentMapDrag(gestures, { width, height }, points, scale, {
    lineMarker: onLineMarkerClick && moves?.lineMarker,
    unsurveyedLine: onUnsurveyedLineClick && moves?.unsurveyedLine,
  })
  // Placing's guide, or the same guide while an unsurveyed line is dragged, worded as placing words it.
  const guide = placing?.guide ?? drag?.guide ?? null
  const guideText = guide && unsurveyedLinePlacing?.guideText(guide)
  const pointerState = usePointerState({ onHover, onHoverEnd })
  const pointer = useSegmentMapPointer(
    points,
    {
      lineMarkers: onLineMarkerClick === undefined ? [] : drawnLineMarkers,
      unsurveyedLines: stubs,
      stationLabels: labels,
    },
    { width, height },
    drag,
    {
      onHover,
      onHoverEnd,
      onStationClick,
      onShotClick,
      onLineMarkerClick,
      onUnsurveyedLineClick,
      onEmptyClick,
    },
    pointerState,
  )
  const placingPointer = usePlacingPointer(
    placing?.pointer ?? null,
    { width, height },
    pointerState,
  )
  const cursor = placing?.cursor ?? drag?.cursor

  const drawing = (
    <svg
      ref={drawingRef}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={fill ? '100%' : undefined}
      {...(label === undefined
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': label })}
      {...(drag && {
        style: { cursor, userSelect: 'none', touchAction: 'none' },
      })}
      {...(placingPointer ?? pointer)}
    >
      {points.map(
        (point, index) =>
          readings.stations[index].openWater && (
            <circle
              key={index}
              data-testid="segment-map-open-water"
              cx={point.x}
              cy={point.y}
              r={openWaterRadius}
              fill={openWaterColor}
            />
          ),
      )}
      {points.slice(1).map((to, index) => {
        const strokeWidth =
          index === highlightedShot ? highlightedShotWidth : shotWidth
        return (
          <line
            key={index}
            data-testid="segment-map-shot"
            x1={points[index].x}
            y1={points[index].y}
            x2={to.x}
            y2={to.y}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeDasharray={shotDashes(
              readings.shots[index].type,
              strokeWidth,
            )}
            strokeLinecap="round"
            data-highlighted={index === highlightedShot || undefined}
          />
        )
      })}
      <UnsurveyedLineStubs lines={stubs} />
      {points.map((point, index) => {
        const highlighted = index === highlightedStation
        if (!stationTypes[readings.stations[index].stationType].bar) {
          return (
            <circle
              key={index}
              data-testid="segment-map-station"
              cx={point.x}
              cy={point.y}
              r={highlighted ? highlightedStationRadius : stationRadius}
              fill="currentColor"
              data-highlighted={highlighted || undefined}
            />
          )
        }
        const { length, width } = highlighted
          ? highlightedEndOfLineBar
          : endOfLineBarSize
        const { from, to } = endOfLineBar(points, readings.shots, index, length)
        return (
          <line
            key={index}
            data-testid="segment-map-station"
            data-end-of-line
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="currentColor"
            strokeWidth={width}
            strokeLinecap="butt"
            data-highlighted={highlighted || undefined}
          />
        )
      })}
      {labels.map(({ station, x, y, fontSize, text }) => (
        <text
          key={station}
          data-testid="segment-map-station-label"
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fontFamily="inherit"
          fontWeight="bold"
          fill="currentColor"
          data-highlighted={station === highlightedStation || undefined}
        >
          {text}
        </text>
      ))}
      {drawnLineMarkers.map(({ key, type, color, x, y, rotation }) => (
        <LineMarkerShape
          key={key}
          type={type}
          color={color}
          x={x}
          y={y}
          rotation={rotation}
        />
      ))}
      {shotEnds.map((point, index) => (
        <circle
          key={index}
          data-testid="segment-map-shot-end"
          data-highlighted
          cx={point.x}
          cy={point.y}
          r={highlightedStationRadius}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        />
      ))}
      {guide && <PlacingGuideMarks guide={guide} text={guideText ?? ''} />}
    </svg>
  )

  return (
    <Box
      ref={boxRef}
      sx={{
        ...(bordered && { border: 1, borderColor: 'divider', borderRadius: 1 }),
        color: 'primary.main',
        lineHeight: 0,
        height: fill ? '100%' : undefined,
        ...(zoomable && { position: 'relative' }),
        '& [data-highlighted]': { color: 'secondary.main' },
      }}
    >
      {onHover === undefined ? (
        drawing
      ) : (
        // Shown and hidden by the hover the segment map reports, not by the tooltip's own listeners.
        <Tooltip
          title={tooltip ?? ''}
          open={tooltip !== undefined && !placing?.hidesTooltip && !drag?.guide}
          followCursor
          disableHoverListener
          disableFocusListener
          disableTouchListener
          slotProps={{
            popper: { 'aria-hidden': true },
            transition: { timeout: 0 },
          }}
        >
          {drawing}
        </Tooltip>
      )}
      {controls !== null && (
        <MapButtons controls={controls} placing={placing?.button} />
      )}
    </Box>
  )
}

export default SegmentMap
