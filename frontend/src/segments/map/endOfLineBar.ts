import type { ShotType } from '../api'
import { crossedShotDirection } from './crossedShot'
import type { Point } from './stationPositions'

// The ends of the bar a segment map draws for an end-of-line station, in the drawing's units.
export type EndOfLineBar = { from: Point; to: Point }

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
