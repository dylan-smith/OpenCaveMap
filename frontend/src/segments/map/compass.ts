import { distance } from './shotFraction'
import type { Point } from './stationPositions'

// How near two points must be to count as one, in the drawing's units, as working a point out in floating point and
// back can move it by a little less.
const samePlace = 1e-6

// The compass direction, in degrees from 0 up to 360, from one point to another on the drawing, which has north up and
// its y running down. Null where they are in one place, which has no direction.
export function compassDirection(from: Point, to: Point): number | null {
  if (distance(from, to) < samePlace) {
    return null
  }
  const degrees = (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI
  return degrees < 0 ? degrees + 360 : degrees
}

// How far a point is from another, in the readings' unit, and in which compass direction (see compassDirection). scale
// is how many of the drawing's units one of the readings' is (see drawingScale). A point in the same place is at no
// distance, in the direction 0. A drawing with no scale, whose stations are all in one place, puts every point at no
// distance.
export function offsetFrom(from: Point, to: Point, scale: number) {
  return {
    offsetDistance: scale > 0 ? distance(from, to) / scale : 0,
    offsetDirection: compassDirection(from, to) ?? 0,
  }
}
