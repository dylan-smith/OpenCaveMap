import type { Point } from './stationPositions'

// A drawing's box, in its own units, and the space kept clear inside each edge.
export type Box = { width: number; height: number; margin: number }

// Something else the fit keeps inside the box besides the points, as an unsurveyed line's stub is: scaled is where it
// lies, as the points do, and fixed how far from there it is drawn whatever the scale, in the drawing's units, whose y
// runs down.
export type Reach = { scaled: Point; fixed: Point }

// A reach along one axis.
type AxisReach = { scaled: number; fixed: number }

// The largest scale at which every reach fits in room along one axis, or Infinity where nothing spreads them as the
// scale grows. Two reaches fit when the one that grows faster is no more than room past the other, which holds up to a
// scale, so the largest is the smallest of those scales over every pair. Only the reaches drawn at no distance farthest
// each way, and every other, can bind. Where the reaches don't fit even at no scale, the scale is 0.
function axisScale(reaches: AxisReach[], room: number) {
  const fixed = reaches.map((reach) => reach.fixed)
  if (Math.max(...fixed) - Math.min(...fixed) > room) {
    return 0
  }
  const unmoved = reaches
    .filter((reach) => reach.fixed === 0)
    .map((reach) => reach.scaled)
  const binding = [
    ...reaches.filter((reach) => reach.fixed !== 0),
    ...(unmoved.length > 0
      ? [
          { scaled: Math.min(...unmoved), fixed: 0 },
          { scaled: Math.max(...unmoved), fixed: 0 },
        ]
      : []),
  ]
  let scale = Infinity
  for (const high of binding) {
    for (const low of binding) {
      if (high.scaled > low.scaled) {
        scale = Math.min(
          scale,
          (room - high.fixed + low.fixed) / (high.scaled - low.scaled),
        )
      }
    }
  }
  return scale
}

// Where each reach is drawn along one axis at a scale, all of them centred on centre.
function placeAxis(reaches: AxisReach[], scale: number, centre: number) {
  const at = reaches.map(({ scaled, fixed }) => scaled * scale + fixed)
  const middle = (Math.min(...at) + Math.max(...at)) / 2
  return at.map((value) => centre + value - middle)
}

// Scales the positions to fill the box inside its margin, keeping their shape, and centres them, with every reach kept
// in the box too. The box's y runs down, so north is at the top. A single station, or stations and reaches all in one
// place, go in the centre, and a segment in a straight line north-south or east-west fills the box along its length.
export function fitToBox(
  points: Point[],
  box: Box,
  reaches: Reach[] = [],
): Point[] {
  if (points.length === 0) {
    return []
  }
  const all = [
    ...points.map((point) => ({ scaled: point, fixed: { x: 0, y: 0 } })),
    ...reaches,
  ]
  const xs = all.map(({ scaled, fixed }) => ({
    scaled: scaled.x,
    fixed: fixed.x,
  }))
  const ys = all.map(({ scaled, fixed }) => ({
    scaled: -scaled.y,
    fixed: fixed.y,
  }))
  const fitted = Math.min(
    axisScale(xs, box.width - 2 * box.margin),
    axisScale(ys, box.height - 2 * box.margin),
  )
  const scale = Number.isFinite(fitted) ? fitted : 0
  const x = placeAxis(xs, scale, box.width / 2)
  const y = placeAxis(ys, scale, box.height / 2)
  return points.map((_, index) => ({ x: x[index], y: y[index] }))
}
