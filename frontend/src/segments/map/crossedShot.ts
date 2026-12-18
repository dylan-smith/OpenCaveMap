import type { ShotType } from '../api'
import { distance } from './shotFraction'
import { shotDrawn } from './stationPositions'
import type { Point } from './stationPositions'

// The shot a station's marks are drawn across or beside, by its position along the segment, or null when it has none:
// an end-of-line station's bar crosses it (see endOfLineBar), and a station's label sits beside it (see
// stationLabel). A station with one shot has that one. A station between two has the permanent one when only one of
// them is, and otherwise the one arriving at it.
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

// A unit step along a station's crossed shot (see crossedShot), in its direction of travel as the drawing has it, where
// shots[i] runs from points[i] to points[i + 1]. Null when the station has no shot, or the shot isn't drawn or is
// drawn with no length, whatever the station's other shot.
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
