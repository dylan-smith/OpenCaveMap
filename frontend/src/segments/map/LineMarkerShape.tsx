import type { LineMarkerColor, LineMarkerType } from '../api'
import { lineMarkerColors } from './lineMarkerColors'

// An arrowhead pointing east, centred on its place, in the drawing's units.
const arrowhead = 'M 7 0 L -6 -6.5 L -3 0 L -6 6.5 Z'

// A cookie's radius, about the size of an arrowhead.
const cookieRadius = 6

// A line marker on the segment map, at its place and turned to its rotation (see lineMarkerPlace), in the shape of its
// type: an arrow as an arrowhead and a cookie as a circle, each filled with its color and outlined so it shows on any
// background. A REM is drawn as a cookie is until it has a shape of its own.
function LineMarkerShape({
  type,
  color,
  x,
  y,
  rotation,
}: {
  type: LineMarkerType
  color: LineMarkerColor
  x: number
  y: number
  rotation: number
}) {
  const look = {
    'data-color': color,
    transform: `translate(${x} ${y}) rotate(${rotation})`,
    fill: lineMarkerColors[color].fill,
    stroke: lineMarkerColors[color].outline,
    strokeWidth: 1,
  }
  return type === 'arrow' ? (
    <path
      data-testid="segment-map-arrow"
      d={arrowhead}
      strokeLinejoin="round"
      {...look}
    />
  ) : (
    <circle data-testid="segment-map-cookie" r={cookieRadius} {...look} />
  )
}

export default LineMarkerShape
