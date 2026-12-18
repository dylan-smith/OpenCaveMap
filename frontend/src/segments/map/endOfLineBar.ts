import type { ShotType } from '../api'
import { distance } from './shotFraction'
import { shotDrawn } from './stationPositions'
import type { Point } from './stationPositions'

// The ends of the bar a segment map draws for an end-of-line station, in the drawing's units.
export type EndOfLineBar = { from: Point; to: Point }

// The shot an end-of-line station's bar crosses, by its position along the segment, or null when it has none. A station
// with one shot crosses that one. A station between two crosses the permanent one when only one of them is, and
// otherwise the one arriving at it.
function crossedShot(station: number, shots: { type: ShotType }[]) {
  const before = station > 0 ? station - 1 : null
  const after = station < shots.length ? station : null
  if (before === null || after === null) {
    return before ?? after
  }
  return shots[after].type === 'permanent' && shots[before].type !== 'permanent'
    ? after
    : before
}

// A unit step along the shot an end-of-line bar would cross at a station (see crossedShot), in its direction of travel
// as the drawing has it, where shots[i] runs from points[i] to points[i + 1]. Null when the station has no shot, or the
// shot it crosses isn't drawn or is drawn with no length, whatever the station's other shot. A T beside a station is
// placed from it too (see tLabel).
export function crossedShotDirection(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
): Point | null {
  const shot = crossedShot(station, shots)
  if (shot === null || !shotDrawn(points, shot)) {
    return null
  }
  const from = points[shot]
  const to = points[shot + 1]
  const length = distance(from, to)
  return length === 0
    ? null
    : { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

// A unit step along the bar for a station: at a right angle to the shot it crosses, and east when there is none (see
// crossedShotDirection).
function barStep(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
) {
  const along = crossedShotDirection(points, shots, station)
  return along === null ? { x: 1, y: 0 } : { x: -along.y, y: along.x }
}

// The bar for the station at points[station], of the length given and centred on it, along barStep.
export function endOfLineBar(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
  length: number,
): EndOfLineBar {
  const centre = points[station]
  const step = barStep(points, shots, station)
  const half = length / 2
  return {
    from: { x: centre.x - step.x * half, y: centre.y - step.y * half },
    to: { x: centre.x + step.x * half, y: centre.y + step.y * half },
  }
}
