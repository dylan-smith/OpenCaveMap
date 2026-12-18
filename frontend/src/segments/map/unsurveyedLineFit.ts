import { fitToBox } from './fitToBox'
import type { Box } from './fitToBox'
import type { Point } from './stationPositions'
import { unsurveyedLinePlace } from './unsurveyedLinePlace'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'

// A point to fit along one axis, drawn at a * scale + b: a is where it lies, in the readings' unit, and b how far it is
// drawn from there whatever the scale, in the drawing's units, as a stub's far end is from its start.
type Reach = { a: number; b: number }

// The largest scale at which every reach fits in room along one axis, or Infinity where nothing spreads them as the
// scale grows. Two reaches fit when the one that grows faster is no more than room past the other, which holds up to a
// scale, so the largest is the smallest of those scales over every pair. Only the reaches at no distance farthest each
// way, and every stub's end, can bind.
function axisScale(reaches: Reach[], room: number) {
  const ends = reaches.filter((reach) => reach.b !== 0)
  const starts = reaches.filter((reach) => reach.b === 0).map(({ a }) => a)
  const binding = [
    ...ends,
    { a: Math.min(...starts), b: 0 },
    { a: Math.max(...starts), b: 0 },
  ]
  let scale = Infinity
  for (const high of binding) {
    for (const low of binding) {
      if (high.a > low.a) {
        scale = Math.min(scale, (room - high.b + low.b) / (high.a - low.a))
      }
    }
  }
  return scale
}

// Where each reach is drawn along one axis at a scale, centred on the drawing's middle, centre.
function placeAxis(reaches: Reach[], scale: number, centre: number) {
  const at = reaches.map(({ a, b }) => a * scale + b)
  const middle = (Math.min(...at) + Math.max(...at)) / 2
  return at.map((value) => centre + value - middle)
}

// Fits the stations to the box inside its margin as fitToBox does, with every unsurveyed line drawn in it too: its start
// and the far end of its stub, fade included, placed as placedUnsurveyedLines places them. A stub is one length in the
// drawing at every scale, so the scale is the largest at which the stations, the starts and the stubs' ends all fit,
// with all of them centred. With stations all in one place there is no scale (see drawingScale), and they are drawn
// where their lines' stubs are centred. Without a line off a shot it draws, the stations fit exactly as fitToBox fits
// them.
export function fitWithUnsurveyedLines(
  positions: Point[],
  lines: MapUnsurveyedLine[],
  box: Box,
): Point[] {
  const drawn = lines.filter((line) => line.shot + 1 < positions.length)
  if (drawn.length === 0) {
    return fitToBox(positions, box)
  }
  // Seen with y down, as the drawing is, and the readings' unit as its scale.
  const flipped = positions.map(({ x, y }) => ({ x, y: -y }))
  const places = drawn.map((line) =>
    unsurveyedLinePlace(flipped[line.shot], flipped[line.shot + 1], line, 1),
  )
  const reaches = (axis: 'x' | 'y') => [
    ...flipped.map((point) => ({ a: point[axis], b: 0 })),
    ...places.flatMap(({ start, end }) => [
      { a: start[axis], b: 0 },
      { a: start[axis], b: end[axis] - start[axis] },
    ]),
  ]
  const xs = reaches('x')
  const ys = reaches('y')
  const spread = flipped.some(
    (point) => point.x !== flipped[0].x || point.y !== flipped[0].y,
  )
  const fitted = Math.min(
    axisScale(xs, box.width - 2 * box.margin),
    axisScale(ys, box.height - 2 * box.margin),
  )
  const scale = spread && Number.isFinite(fitted) ? Math.max(0, fitted) : 0
  const x = placeAxis(xs, scale, box.width / 2)
  const y = placeAxis(ys, scale, box.height / 2)
  return positions.map((_, index) => ({ x: x[index], y: y[index] }))
}
