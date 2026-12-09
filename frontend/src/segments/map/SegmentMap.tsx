import Box from '@mui/material/Box'
import type { UnitSystem } from '../../projects/api'
import { fitScale, fitToBox } from './fitToBox'
import { roundScaleBar } from './scaleBar'
import { stationLabels } from './stationLabels'
import { stationPositions } from './stationPositions'
import type { SegmentReadings } from './stationPositions'

const stationRadius = 5
// Labels and the scale bar's text are this size, in the drawing's units, and with either the drawing keeps this much
// clear inside its edges, for a label beside a station at the edge and for the scale bar at the bottom.
const fontSize = 14
const textMargin = 40
// The scale bar's distance from the drawing's left and bottom edges.
const barInset = 10

// A segment map: the segment seen from above with north up, a dot for each station that can be placed and a line for
// each shot between them, fitted to the box. With a label it is an image of that name. Without one it is hidden from
// assistive technology, as a thumbnail beside text that already names the segment would be. width and height are the
// drawing's own units, which set its shape: it fills the width it is given.
function SegmentMap({
  readings,
  label,
  width = 400,
  height = 300,
  labels,
  scaleBar,
}: {
  readings: SegmentReadings
  label?: string
  width?: number
  height?: number
  // With labels, each station's label is drawn beside it, thinned where they would overlap.
  labels?: { segmentNumber: number }
  // With scaleBar, a scale bar up to a quarter of the width is drawn in the bottom left, in the readings' unit system.
  scaleBar?: { unitSystem: UnitSystem }
}) {
  const positions = stationPositions(readings)
  const box = {
    width,
    height,
    margin: labels || scaleBar ? textMargin : stationRadius * 3,
  }
  const points = fitToBox(positions, box)
  const bar =
    scaleBar &&
    roundScaleBar(fitScale(positions, box), width / 4, scaleBar.unitSystem)

  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        color: 'primary.main',
        lineHeight: 0,
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        {...(label === undefined
          ? { 'aria-hidden': true }
          : { role: 'img', 'aria-label': label })}
      >
        {points.slice(1).map((to, index) => (
          <line
            key={index}
            data-testid="segment-map-shot"
            x1={points[index].x}
            y1={points[index].y}
            x2={to.x}
            y2={to.y}
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
        {points.map((point, index) => (
          <circle
            key={index}
            data-testid="segment-map-station"
            cx={point.x}
            cy={point.y}
            r={stationRadius}
            fill="currentColor"
          />
        ))}
        {labels && (
          <Box
            component="g"
            sx={{ color: 'text.primary' }}
            fill="currentColor"
            fontSize={fontSize}
          >
            {stationLabels(points, labels.segmentNumber, fontSize).map(
              ({ text, at }) => (
                <text
                  key={text}
                  data-testid="segment-map-label"
                  x={at.x + stationRadius}
                  y={at.y - stationRadius}
                >
                  {text}
                </text>
              ),
            )}
          </Box>
        )}
        {bar && (
          <Box
            component="g"
            data-testid="segment-map-scale-bar"
            sx={{ color: 'text.secondary' }}
            fill="currentColor"
            fontSize={fontSize}
          >
            <rect
              x={barInset}
              y={height - barInset - 3}
              width={bar.length}
              height={3}
            />
            <text x={barInset} y={height - barInset - 7}>
              {bar.text}
            </text>
          </Box>
        )}
      </svg>
    </Box>
  )
}

export default SegmentMap
