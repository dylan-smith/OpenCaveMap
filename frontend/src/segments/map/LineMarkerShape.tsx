import type { LineMarkerColor, LineMarkerType } from '../api'
import { lineMarkerColors } from './lineMarkerColors'

// An arrowhead pointing east, centred on its place, in the drawing's units.
const arrowhead = 'M 7 0 L -6 -6.5 L -3 0 L -6 6.5 Z'

// A cookie's radius, about the size of an arrowhead.
const cookieRadius = 6

// A REM's length along its shot and its width across it, about the size of an arrowhead.
const remLength = 16
const remWidth = 8

// A line marker on the segment map, at its place and turned to its rotation (see lineMarkerPlace), in the shape of its
// type: an arrow as an arrowhead, a cookie as a circle and a REM as a rectangle with its long side along the shot, each
// filled with its color and outlined so it shows on any background.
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
  switch (type) {
    case 'arrow':
      return (
        <path
          data-testid="segment-map-arrow"
          d={arrowhead}
          strokeLinejoin="round"
          {...look}
        />
      )
    case 'cookie':
      return (
        <circle data-testid="segment-map-cookie" r={cookieRadius} {...look} />
      )
    case 'rem':
      return (
        <rect
          data-testid="segment-map-rem"
          x={-remLength / 2}
          y={-remWidth / 2}
          width={remLength}
          height={remWidth}
          {...look}
        />
      )
  }
}

export default LineMarkerShape
