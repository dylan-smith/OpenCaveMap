import type { Point } from '../segments/map/stationPositions'
import { openWaterRadius } from '../segments/map/stationSizes'

// How far up and to the right of its spot a connected spot's label starts, in the drawing's units: clear of the
// spot's dot and of an open-water disc.
const offset = openWaterRadius * Math.SQRT1_2

// A connected spot's label on the project map, such as "1.4 / 2.0", up and to the right of where the spot is drawn,
// with a white edge that keeps it readable over the lines under it.
function SpotLabel({ text, at }: { text: string; at: Point }) {
  return (
    <text
      data-testid="project-map-spot-label"
      x={at.x + offset}
      y={at.y - offset}
      fontSize={13}
      fontFamily="inherit"
      fontWeight="bold"
      fill="currentColor"
      stroke="white"
      strokeWidth={3}
      paintOrder="stroke"
    >
      {text}
    </text>
  )
}

export default SpotLabel
