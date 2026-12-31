import { endOfLineBar } from './endOfLineBar'
import type { placedLineMarkers } from './lineMarkerPlace'
import LineMarkerShape from './LineMarkerShape'
import { shotDrawn } from './stationPositions'
import type { Point, SegmentReadings } from './stationPositions'
import { highlightedStationRadius, stationRadius } from './stationSizes'
import type { placedStationLabels } from './stationLabel'
import { stationTypes } from '../stationTypes'

// An end-of-line station is a bar across its shot in place of its dot (see endOfLineBar), longer than the dot is wide and
// thicker than the shot, so it reads as the line stopping there. Highlighted, it is longer and thicker, as a dot is.
const endOfLineBarSize = { length: 16, width: 3 }
const highlightedEndOfLineBar = { length: 24, width: 5 }

// The upper of a segment's marks (see SegmentMarks): the stations, each a dot or an end-of-line bar across its shot,
// their labels, the line markers, each in its own color, and, for a highlighted shot, rings at its ends, so one of no
// length, hidden under its stations' dots, still shows. A highlighted station is drawn larger as well as in another
// color (see stationSizes). A station among drawnElsewhere, by its position along the segment, is left out.
function SegmentStations({
  points,
  readings,
  labels,
  lineMarkers,
  highlightedStation,
  highlightedShot,
  drawnElsewhere,
}: {
  points: Point[]
  readings: SegmentReadings
  labels: ReturnType<typeof placedStationLabels>
  lineMarkers: ReturnType<typeof placedLineMarkers>
  highlightedStation: number | null
  highlightedShot: number | null
  drawnElsewhere: Set<number>
}) {
  const shotEnds =
    highlightedShot !== null && shotDrawn(points, highlightedShot)
      ? points.slice(highlightedShot, highlightedShot + 2)
      : []
  return (
    <>
      {points.map((point, index) => {
        if (drawnElsewhere.has(index)) {
          return null
        }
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

export default SegmentStations
