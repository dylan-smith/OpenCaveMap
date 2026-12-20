import { endOfLineBar } from './endOfLineBar'
import type { placedLineMarkers } from './lineMarkerPlace'
import LineMarkerShape from './LineMarkerShape'
import { shotDashes } from './shotStroke'
import { shotDrawn } from './stationPositions'
import type { Point, SegmentReadings } from './stationPositions'
import {
  highlightedStationRadius,
  openWaterRadius,
  stationRadius,
} from './stationSizes'
import type { placedStationLabels } from './stationLabel'
import { stationTypes } from '../stationTypes'
import type { placedUnsurveyedLines } from './unsurveyedLinePlace'
import UnsurveyedLineStubs from './UnsurveyedLineStubs'

const shotWidth = 2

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

// One segment's marks, drawn at the points given in the drawing's own units, where points[i] is station i's and
// readings.shots[i] runs from points[i] to points[i + 1]: open water discs under everything, then the shots, dashed for
// a jump shot, the unsurveyed line stubs, the stations, each a dot or an end-of-line bar across its shot, their labels,
// the line markers, each in its own color, and, for a highlighted shot, rings at its ends. labels, unsurveyedLines and
// lineMarkers are already placed at the same points (see placedStationLabels, placedUnsurveyedLines and
// placedLineMarkers), and one on a shot that isn't drawn isn't given. highlightedStation and highlightedShot pick out
// one by its position along the segment, and one that isn't drawn picks out nothing. These are SVG children with no
// viewport, pointer or border of their own, so a drawing may hold the marks of several segments. All but the open water
// discs and the line markers are drawn in currentColor, so the caller sets their color, and a highlighted mark, which
// has data-highlighted, is drawn larger or wider but in the same color unless the caller colors [data-highlighted] too,
// as SegmentMap's container does with color: 'primary.main' and its '& [data-highlighted]' rule.
function SegmentMarks({
  points,
  readings,
  labels,
  unsurveyedLines,
  lineMarkers,
  highlightedStation,
  highlightedShot,
}: {
  points: Point[]
  readings: SegmentReadings
  labels: ReturnType<typeof placedStationLabels>
  unsurveyedLines: ReturnType<typeof placedUnsurveyedLines>
  lineMarkers: ReturnType<typeof placedLineMarkers>
  highlightedStation: number | null
  highlightedShot: number | null
}) {
  const shotEnds =
    highlightedShot !== null && shotDrawn(points, highlightedShot)
      ? points.slice(highlightedShot, highlightedShot + 2)
      : []
  return (
    <>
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
      <UnsurveyedLineStubs lines={unsurveyedLines} />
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
      {lineMarkers.map(({ key, type, color, x, y, rotation }) => (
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
    </>
  )
}

export default SegmentMarks
