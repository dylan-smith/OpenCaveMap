import { compassDirection, nearestPoint, offsetFrom } from './nearestPoint'
import type { SegmentMapTarget } from './pointerTarget'
import type { Point } from './stationPositions'
import { stubEnd, unsurveyedLinePlace } from './unsurveyedLinePlace'

// Where an unsurveyed line being placed starts, as it is kept (see MapUnsurveyedLine): the shot it is off, the
// fraction along it of the point it is placed against, and how far its start is from that point, in the readings'
// unit, and in which compass direction. Kept so, not as a point on the drawing, it stays put as the view zooms.
export type PlacingStart = {
  shot: number
  position: number
  offsetDistance: number
  offsetDirection: number
}

// An unsurveyed line once placed: its start, and the compass direction it heads in, in degrees.
export type PlacedUnsurveyedLine = PlacingStart & { direction: number }

// Placing an unsurveyed line, in one of its two steps: choosing its start, then aiming it from the start chosen.
// pointer is where the pointer is on the drawing, in its units, or null while it isn't on it. Not placing is null.
export type Placing =
  | { step: 'start'; pointer: Point | null }
  | { step: 'aim'; start: PlacingStart; pointer: Point | null }

// What placing shows on the drawing, in its units, and the shot it highlights. Choosing the start, it is the point on
// the surveyed line nearest the pointer and the pointer, and how far apart they are, in the readings' unit. Aiming, it
// is the start, and with the pointer on the drawing anywhere but on the start, the pointer, the stub towards it and the
// direction it heads in.
export type PlacingGuide =
  | {
      step: 'start'
      shot: number
      nearest: Point
      pointer: Point
      offsetDistance: number
    }
  | {
      step: 'aim'
      shot: number
      start: Point
      aim: { pointer: Point; end: Point; direction: number } | null
    }

// Placing after the button that starts it is pressed: it starts placing, choosing the start, or ends placing at
// either step, leaving nothing placed.
export function placingPressed(placing: Placing | null): Placing | null {
  return placing === null ? { step: 'start', pointer: null } : null
}

// Placing with the pointer moved to a point on the drawing, or off it, for null.
export function placingMoved(placing: Placing, pointer: Point | null): Placing {
  return { ...placing, pointer }
}

// Where an unsurveyed line being placed starts on the drawing, given where each station is drawn and scale, how many of
// the drawing's units one of the readings' is (see drawingScale). Null where its shot isn't drawn.
function startAt(start: PlacingStart, points: Point[], scale: number) {
  return start.shot + 1 < points.length
    ? unsurveyedLinePlace(
        points[start.shot],
        points[start.shot + 1],
        { ...start, direction: 0 },
        scale,
      ).start
    : null
}

// What placing shows (see PlacingGuide), given where each station is drawn and the drawing's scale. Choosing the
// start, nothing shows while the pointer is off the drawing or no shot is drawn. Aiming, the start shows wherever the
// pointer is, and nothing once its shot isn't drawn.
export function placingGuide(
  placing: Placing,
  points: Point[],
  scale: number,
): PlacingGuide | null {
  const { pointer } = placing
  if (placing.step === 'start') {
    const nearest = pointer && nearestPoint(pointer, points)
    return (
      pointer &&
      nearest && {
        step: 'start',
        shot: nearest.shot,
        nearest: nearest.at,
        pointer,
        offsetDistance: offsetFrom(nearest.at, pointer, scale).offsetDistance,
      }
    )
  }
  const at = startAt(placing.start, points, scale)
  if (at === null) {
    return null
  }
  const direction = pointer && compassDirection(at, pointer)
  return {
    step: 'aim',
    shot: placing.start.shot,
    start: at,
    aim:
      pointer === null || direction === null
        ? null
        : { pointer, end: stubEnd(at, direction), direction },
  }
}

// The shot placing highlights, as hover would (see SegmentMapTarget), or nothing while it shows no guide.
export function placingTarget(
  guide: PlacingGuide | null,
): SegmentMapTarget | undefined {
  return guide ? { shot: guide.shot } : undefined
}

// Placing after a click, or a finger's lift, at a point on the drawing, and the unsurveyed line it places, if any.
// Choosing the start, it commits the start beside the point on the surveyed line nearest the pointer, at the pointer,
// and goes on to aiming. Aiming, it commits the direction from the start to the pointer, places the line and ends
// placing. A click with no shot drawn, or on the start itself, which has no direction, does nothing.
export function placingCommitted(
  placing: Placing,
  pointer: Point,
  points: Point[],
  scale: number,
): { placing: Placing | null; placed: PlacedUnsurveyedLine | null } {
  if (placing.step === 'start') {
    const nearest = nearestPoint(pointer, points)
    if (nearest === null) {
      return { placing, placed: null }
    }
    const start = {
      shot: nearest.shot,
      position: nearest.position,
      ...offsetFrom(nearest.at, pointer, scale),
    }
    return { placing: { step: 'aim', start, pointer }, placed: null }
  }
  const at = startAt(placing.start, points, scale)
  const direction = at && compassDirection(at, pointer)
  return direction === null
    ? { placing, placed: null }
    : { placing: null, placed: { ...placing.start, direction } }
}
