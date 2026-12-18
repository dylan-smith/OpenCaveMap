import type { UnsurveyedLinePlacement } from '../api'
import { distance, pointAlong } from './shotFraction'
import type { Point } from './stationPositions'

// An unsurveyed line as a segment map draws it: the shot it is off, by its position along the segment counting from
// 0, and its placement beside that shot, its offset distance in the readings' unit (ADR 0005). key names it.
export type MapUnsurveyedLine = UnsurveyedLinePlacement & {
  key: string
  shot: number
}

// Where an unsurveyed line is drawn, in the drawing's units: from its start to the far end of its stub.
export type UnsurveyedLinePlace = { start: Point; end: Point }

// How long an unsurveyed line's stub is drawn, in the drawing's units, at every zoom, so it never claims a length.
export const unsurveyedLineStub = 40

// A step of a length in a compass direction, in the drawing's units, as the drawing has north up and its y runs down.
function compassStep(degrees: number, length: number): Point {
  const radians = (degrees * Math.PI) / 180
  return { x: length * Math.sin(radians), y: -length * Math.cos(radians) }
}

// Where the far end of a stub from a start in a compass direction is drawn.
export function stubEnd(start: Point, direction: number): Point {
  const stub = compassStep(direction, unsurveyedLineStub)
  return { x: start.x + stub.x, y: start.y + stub.y }
}

// Where an unsurveyed line is drawn off the shot drawn from one point to another: its start is offsetDistance from the
// point its position names on the shot, in its offset direction, and its stub runs from there in its direction. scale
// is how many of the drawing's units one of the readings' is (see drawingScale). Only the point on the shot depends on
// the shot's readings, so correcting a distance or an azimuth slides the line with that point and never turns it.
export function unsurveyedLinePlace(
  from: Point,
  to: Point,
  line: UnsurveyedLinePlacement,
  scale: number,
): UnsurveyedLinePlace {
  const point = pointAlong(from, to, line.position)
  const offset = compassStep(line.offsetDirection, line.offsetDistance * scale)
  const start = { x: point.x + offset.x, y: point.y + offset.y }
  return { start, end: stubEnd(start, line.direction) }
}

// Whether a segment map draws the shot at a position along the segment, counting from 0, with these stations: it runs
// from the station at that position to the next.
export function drawsShot(stations: Point[], shot: number) {
  return shot + 1 < stations.length
}

// Whether every station is in one place, where a drawing has no scale (see drawingScale).
export function allInOnePlace(positions: Point[]) {
  return positions.every((position) => distance(positions[0], position) === 0)
}

// How many of the drawing's units one of the readings' is, from where the stations lie seen from above (see
// stationPositions) and where they are drawn. Fitting and zooming keep the segment's shape, so it is the same between
// any two stations, and it is found from the station farthest from the first. With every station in one place there
// is no scale, and it is 0.
export function drawingScale(positions: Point[], drawn: Point[]) {
  if (allInOnePlace(positions)) {
    return 0
  }
  let farthest = 0
  let scale = 0
  for (
    let index = 1;
    index < Math.min(positions.length, drawn.length);
    index++
  ) {
    const apart = distance(positions[0], positions[index])
    if (apart > farthest) {
      farthest = apart
      scale = distance(drawn[0], drawn[index]) / apart
    }
  }
  return scale
}

// The unsurveyed lines a segment map draws, in the order given, each with its place: those off a shot it draws, which
// runs from points[shot] to points[shot + 1]. Each has from too, where it is kept, for a drag to take it from (see
// UnsurveyedLineFrom), its order counting the unsurveyed lines given before it off its shot.
export function placedUnsurveyedLines(
  points: Point[],
  scale: number,
  lines: MapUnsurveyedLine[],
) {
  return lines.flatMap(({ key, ...line }, index) =>
    drawsShot(points, line.shot)
      ? [
          {
            key,
            from: {
              line,
              order: lines
                .slice(0, index)
                .filter((before) => before.shot === line.shot).length,
            },
            ...unsurveyedLinePlace(
              points[line.shot],
              points[line.shot + 1],
              line,
              scale,
            ),
          },
        ]
      : [],
  )
}
