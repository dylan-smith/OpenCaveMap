import {
  distance,
  distanceToShot,
  pointAlong,
  shotFraction,
} from './shotFraction'
import type { Point } from './stationPositions'

// A point on the surveyed line a segment map draws: shot, the shot's index along the segment counting from 0, position,
// the fraction along that shot (see shotFraction), with 0 and 1 at its stations, and at, where it is drawn.
export type SurveyedLinePoint = { shot: number; position: number; at: Point }

// How near two points must be to count as one, in the drawing's units, as working a point out in floating point and
// back can move it by a little less.
const samePlace = 1e-6

// The point on the surveyed line nearest a point, given where each station is drawn, both in the drawing's units: on
// the drawn shot nearest it, the first of equals, at the fraction of it nearest the point. So beside a station two shots
// share it is on whichever of them the point is nearer, and beyond an end of the segment it is that end's station. Null
// where no shot is drawn.
export function nearestPoint(
  point: Point,
  points: Point[],
): SurveyedLinePoint | null {
  let shot: number | null = null
  let shotDistance = Infinity
  for (const [index, to] of points.slice(1).entries()) {
    const away = distanceToShot(point, points[index], to)
    if (away < shotDistance) {
      shot = index
      shotDistance = away
    }
  }
  if (shot === null) {
    return null
  }
  const position = shotFraction(point, points[shot], points[shot + 1])
  return {
    shot,
    position,
    at: pointAlong(points[shot], points[shot + 1], position),
  }
}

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
