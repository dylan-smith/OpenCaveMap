import { distance, pointAlong } from './shotFraction'
import type { Point } from './stationPositions'

// An unsurveyed line as a segment map draws it: the shot it is off, by its position along the segment counting from
// 0, the fraction along that shot of the point it is placed against (see shotFraction), how far its start is from that
// point, in the readings' unit, and the compass directions, in degrees, its start lies in from that point and it heads
// in (ADR 0005). key names it.
export type MapUnsurveyedLine = {
  key: string
  shot: number
  position: number
  offsetDistance: number
  offsetDirection: number
  direction: number
}

// Where an unsurveyed line is drawn, in the drawing's units: from its start to the far end of its stub.
export type UnsurveyedLinePlace = { start: Point; end: Point }

// How long an unsurveyed line's stub is drawn, in the drawing's units, at every zoom, so it never claims a length.
export const unsurveyedLineStub = 28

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
  line: Omit<MapUnsurveyedLine, 'key' | 'shot'>,
  scale: number,
): UnsurveyedLinePlace {
  const point = pointAlong(from, to, line.position)
  const offset = compassStep(line.offsetDirection, line.offsetDistance * scale)
  const start = { x: point.x + offset.x, y: point.y + offset.y }
  return { start, end: stubEnd(start, line.direction) }
}

// How many of the drawing's units one of the readings' is, from where the stations lie seen from above (see
// stationPositions) and where they are drawn. Fitting and zooming keep the segment's shape, so it is the same between
// any two stations, and it is found from the station farthest from the first. With every station in one place there
// is no scale, and it is 0.
export function drawingScale(positions: Point[], drawn: Point[]) {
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
    line.shot + 1 < points.length
      ? [
          {
            key,
            from: {
              ...line,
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
