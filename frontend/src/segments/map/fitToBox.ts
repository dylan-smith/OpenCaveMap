import type { Point } from './stationPositions'

// A drawing's box, in its own units, and the space kept clear inside each edge.
export type Box = { width: number; height: number; margin: number }

// Scales the positions to fill the box inside its margin, keeping their shape, and centres them. The box's y runs
// down, so north is at the top. A single station, or stations all in one place, go in the centre, and a segment in a
// straight line north-south or east-west fills the box along its length.
export function fitToBox(points: Point[], box: Box): Point[] {
  if (points.length === 0) {
    return []
  }
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = maxX - minX
  const spanY = maxY - minY
  const scales = [
    spanX > 0 ? (box.width - 2 * box.margin) / spanX : Infinity,
    spanY > 0 ? (box.height - 2 * box.margin) / spanY : Infinity,
  ]
  const fitted = Math.min(...scales)
  const scale = Number.isFinite(fitted) ? fitted : 0
  const centreX = (minX + maxX) / 2
  const centreY = (minY + maxY) / 2
  return points.map((point) => ({
    x: box.width / 2 + (point.x - centreX) * scale,
    y: box.height / 2 - (point.y - centreY) * scale,
  }))
}
