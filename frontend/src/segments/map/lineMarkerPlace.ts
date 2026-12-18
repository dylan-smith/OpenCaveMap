import type {
  LineMarkerColor,
  LineMarkerDirection,
  LineMarkerType,
} from '../api'
import { pointAlong } from './shotFraction'
import { shotDrawn } from './stationPositions'
import type { Point } from './stationPositions'

// A line marker as a segment map draws it: the shot it is on, by its position along the segment counting from 0, and
// a fraction along that shot (see shotFraction), with its type, and an arrow's direction. key names it in what the
// segment map reports of it.
export type MapLineMarker = {
  key: string
  shot: number
  position: number
  type: LineMarkerType
  direction: LineMarkerDirection | null
  color: LineMarkerColor
}

// Where a line marker is drawn, in the drawing's units, and its rotation in degrees from pointing east, clockwise as
// the drawing's y runs down, from 0 up to but not including 360.
export type LineMarkerPlace = Point & { rotation: number }

function degrees(radians: number) {
  const turned = (radians * 180) / Math.PI
  return ((turned % 360) + 360) % 360
}

// The place of a line marker a fraction along the shot drawn from one point to another, turned along it: an arrow to
// point towards the station its direction names, and one with no direction towards the station the shot runs to. A
// shot of no length has its stations in one place, so the line marker is there, turned to the shot's azimuth, in
// degrees, as the drawing has north up.
export function lineMarkerPlace(
  from: Point,
  to: Point,
  position: number,
  direction: LineMarkerDirection | null,
  azimuth: number,
): LineMarkerPlace {
  const along =
    from.x === to.x && from.y === to.y
      ? degrees(((azimuth - 90) * Math.PI) / 180)
      : degrees(Math.atan2(to.y - from.y, to.x - from.x))
  return {
    ...pointAlong(from, to, position),
    rotation: direction === 'towardsFrom' ? (along + 180) % 360 : along,
  }
}

// The line markers a segment map draws, in the order given, each with its place: those on a shot it draws, which runs
// from points[shot] to points[shot + 1]. shots gives each shot's azimuth in degrees. Each has start too, where it is on
// the segment for a drag to take it from (see LineMarkerStart), its order counting the line markers given before it on
// its shot.
export function placedLineMarkers(
  points: Point[],
  shots: { azimuth: number | null }[],
  lineMarkers: MapLineMarker[],
) {
  return lineMarkers.flatMap((lineMarker, index) => {
    const azimuth = shots[lineMarker.shot]?.azimuth
    const order = lineMarkers
      .slice(0, index)
      .filter((before) => before.shot === lineMarker.shot).length
    return shotDrawn(points, lineMarker.shot) && typeof azimuth === 'number'
      ? [
          {
            key: lineMarker.key,
            type: lineMarker.type,
            color: lineMarker.color,
            start: {
              shot: lineMarker.shot,
              position: lineMarker.position,
              order,
            },
            ...lineMarkerPlace(
              points[lineMarker.shot],
              points[lineMarker.shot + 1],
              lineMarker.position,
              lineMarker.direction,
              azimuth,
            ),
          },
        ]
      : []
  })
}
