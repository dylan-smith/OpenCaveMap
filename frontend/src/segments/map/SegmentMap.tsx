import Box from '@mui/material/Box'
import { fitToBox } from './fitToBox'
import { stationPositions } from './stationPositions'
import type { SegmentReadings } from './stationPositions'

const stationRadius = 5

// A segment map: the segment seen from above with north up, a dot for each station that can be placed and a line for
// each shot between them, fitted to the box. With a label it is an image of that name. Without one it is hidden from
// assistive technology, as a thumbnail beside text that already names the segment would be. width and height are the
// drawing's own units, which set its shape: it fills the width it is given.
function SegmentMap({
  readings,
  label,
  width = 400,
  height = 300,
}: {
  readings: SegmentReadings
  label?: string
  width?: number
  height?: number
}) {
  const points = fitToBox(stationPositions(readings), {
    width,
    height,
    margin: stationRadius * 3,
  })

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
      </svg>
    </Box>
  )
}

export default SegmentMap
