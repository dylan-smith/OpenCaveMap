import { distanceToShot, pointAlong, shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// A point on the surveyed line a segment map draws: shot, the shot's index along the segment counting from 0, position,
// the fraction along that shot (see shotFraction), with 0 and 1 at its stations, and at, where it is drawn.
export type SurveyedLinePoint = { shot: number; position: number; at: Point }

// Where the stations of a drawing are drawn, in its units, and on a drawing of several segments, whose stations points
// has in turn, segmentStarts, where each segment's start among them.
export type DrawnStations = { points: Point[]; segmentStarts?: number[] }

// The point on the surveyed line nearest a point, given where each station is drawn, both in the drawing's units: on
// the drawn shot nearest it, the first of equals, at the fraction of it nearest the point. So beside a station two
// shots share it is on whichever of them the point is nearer, and beyond an end of the segment it is that end's
// station. Null where no shot is drawn. On a drawing of several segments, points are every segment's stations in turn,
// and segmentStarts where each segment's start among them, as for pointerTarget.
export function nearestPoint(
  point: Point,
  points: Point[],
  segmentStarts: number[] = [],
): SurveyedLinePoint | null {
  let shot: number | null = null
  let shotDistance = Infinity
  for (const [index, to] of points.slice(1).entries()) {
    // No shot runs from the last station of one segment to the first of the next.
    if (segmentStarts.includes(index + 1)) {
      continue
    }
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
