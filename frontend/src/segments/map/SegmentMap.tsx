import Box from '@mui/material/Box'
import type { UnitSystem } from '../../projects/api'
import { fontSize, segmentMapLayout, stationRadius } from './segmentMapLayout'
import type { SegmentReadings } from './stationPositions'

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
  const layout = segmentMapLayout(readings, {
    width,
    height,
    labels,
    scaleBar,
  })
  const { points } = layout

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
        <Box
          component="g"
          sx={{ color: 'text.primary' }}
          fill="currentColor"
          fontSize={fontSize}
        >
          {layout.labels.map(({ text, x, y, anchor }) => (
            <text
              key={text}
              data-testid="segment-map-label"
              x={x}
              y={y}
              textAnchor={anchor}
            >
              {text}
            </text>
          ))}
        </Box>
        {layout.scaleBar && (
          <Box
            component="g"
            data-testid="segment-map-scale-bar"
            sx={{ color: 'text.secondary' }}
            fill="currentColor"
            fontSize={fontSize}
          >
            <rect
              x={layout.scaleBar.x}
              y={layout.scaleBar.y}
              width={layout.scaleBar.length}
              height={layout.scaleBar.thickness}
            />
            <text x={layout.scaleBar.x} y={layout.scaleBar.textY}>
              {layout.scaleBar.text}
            </text>
          </Box>
        )}
      </svg>
    </Box>
  )
}

export default SegmentMap
