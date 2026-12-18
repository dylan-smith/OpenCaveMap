import type { ShotType } from '../api'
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

// The bar for the station at points[station], of the length given and centred on it, at a right angle to the shot it
// crosses (see crossedShot) as the drawing has it, where shots[i] runs from points[i] to points[i + 1]. When that shot
// isn't drawn, or is drawn with no length, or the station has no shot, the bar runs east to west. It doesn't turn to
// the station's other shot: that data is about to be fixed, and the simplest drawing serves until it is.
export function endOfLineBar(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
  length: number,
): EndOfLineBar {
  const centre = points[station]
  const shot = crossedShot(station, shots)
  const from = shot === null ? undefined : points.at(shot)
  const to = shot === null ? undefined : points.at(shot + 1)
  const along =
    from === undefined || to === undefined
      ? 0
      : Math.hypot(to.x - from.x, to.y - from.y)
  // A unit step along the bar: across the shot, or east when there is no shot to cross.
  const step =
    from === undefined || to === undefined || along === 0
      ? { x: 1, y: 0 }
      : { x: -(to.y - from.y) / along, y: (to.x - from.x) / along }
  const half = length / 2
  return {
    from: { x: centre.x - step.x * half, y: centre.y - step.y * half },
    to: { x: centre.x + step.x * half, y: centre.y + step.y * half },
  }
}
