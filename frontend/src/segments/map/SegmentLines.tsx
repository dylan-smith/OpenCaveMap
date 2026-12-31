import type { ComponentProps } from 'react'
import { shotDashes } from './shotStroke'
import type { Point, SegmentReadings } from './stationPositions'
import { openWaterRadius } from './stationSizes'
import UnsurveyedLineStubs from './UnsurveyedLineStubs'

const shotWidth = 2

// A highlighted shot is drawn wider as well as in another color, so it doesn't rely on color.
const highlightedShotWidth = 5

// A station in open water's disc (see openWaterRadius) is a fixed light blue, not the highlight's color, and it doesn't
// change with highlight. It fits the margin the drawing keeps around the stations (see drawingMargin).
const openWaterColor = '#9fd4f5'

// The lower of a segment's marks (see SegmentMarks): open water discs under everything, then the shots, dashed for a
// jump shot, and the unsurveyed line stubs. The disc of a station among drawnElsewhere, by its position along the
// segment, is left out.
function SegmentLines({
  points,
  readings,
  unsurveyedLines,
  highlightedShot,
  drawnElsewhere,
}: {
  points: Point[]
  readings: SegmentReadings
  unsurveyedLines: ComponentProps<typeof UnsurveyedLineStubs>['lines']
  highlightedShot: number | null
  drawnElsewhere: Set<number>
}) {
  return (
    <>
      {points.map(
        (point, index) =>
          readings.stations[index].openWater &&
          !drawnElsewhere.has(index) && (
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
    </>
  )
}

export default SegmentLines
