import type { UnsurveyedLinePlacement } from '../api'
import { compassDirection, offsetFrom } from './compass'
import { nearestPoint } from './nearestPoint'
import type { SegmentMapTarget } from './pointerTarget'
import type { Point } from './stationPositions'
import { stubEnd, unsurveyedLinePlace } from './unsurveyedLinePlace'

// An unsurveyed line once placed: the shot it is off, by its position along the segment counting from 0, and its
// placement beside it, its offset distance in the readings' unit.
export type PlacedUnsurveyedLine = UnsurveyedLinePlacement & { shot: number }

// Where an unsurveyed line being placed starts, as it is kept: its placement without the direction it heads in. Kept
// so, not as a point on the drawing, it stays put as the view zooms.
export type PlacingStart = Omit<PlacedUnsurveyedLine, 'direction'>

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

// Whether the button that starts and ends placing can be pressed, given where each station is drawn: while a shot is
// drawn, to start it, and while it is under way, to end it.
export function placingButtonEnabled(placing: Placing | null, points: Point[]) {
  return placing !== null || points.length > 1
}

// Placing with the pointer moved to a point on the drawing, or off it, for null.
export function placingMoved(placing: Placing, pointer: Point | null): Placing {
  return { ...placing, pointer }
}

// The start a pointer at a point chooses, given where each station is drawn and scale, how many of the drawing's units
// one of the readings' is (see drawingScale): beside the point on the surveyed line nearest the pointer, at the
// pointer, with that point. Null where no shot is drawn. A drag of a placed line's start moves it by this too.
// segmentStarts is for a drawing of several segments (see nearestPoint).
export function startFrom(
  pointer: Point,
  points: Point[],
  scale: number,
  segmentStarts?: number[],
) {
  const nearest = nearestPoint(pointer, points, segmentStarts)
  return (
    nearest && {
      nearest: nearest.at,
      start: {
        shot: nearest.shot,
        position: nearest.position,
        ...offsetFrom(nearest.at, pointer, scale),
      },
    }
  )
}

// Where a start is drawn, given where each station is drawn and the drawing's scale, and the direction from it to the
// pointer, or null with the pointer off the drawing or on the start. Null where the start's shot isn't drawn. A drag
// of a placed line's far end re-aims it by this too.
export function aimFrom(
  start: PlacingStart,
  pointer: Point | null,
  points: Point[],
  scale: number,
) {
  if (start.shot + 1 >= points.length) {
    return null
  }
  const at = unsurveyedLinePlace(
    points[start.shot],
    points[start.shot + 1],
    { ...start, direction: 0 },
    scale,
  ).start
  return { at, direction: pointer && compassDirection(at, pointer) }
}

// What placing shows (see PlacingGuide), given where each station is drawn and the drawing's scale. Choosing the
// start, nothing shows while the pointer is off the drawing or no shot is drawn. Aiming, the start shows wherever the
// pointer is, and nothing once its shot isn't drawn. segmentStarts is startFrom's.
export function placingGuide(
  placing: Placing,
  points: Point[],
  scale: number,
  segmentStarts?: number[],
): PlacingGuide | null {
  const { pointer } = placing
  if (placing.step === 'start') {
    const chosen = pointer && startFrom(pointer, points, scale, segmentStarts)
    return (
      pointer &&
      chosen && {
        step: 'start',
        shot: chosen.start.shot,
        nearest: chosen.nearest,
        pointer,
        offsetDistance: chosen.start.offsetDistance,
      }
    )
  }
  const aimed = aimFrom(placing.start, pointer, points, scale)
  if (aimed === null) {
    return null
  }
  const { at, direction } = aimed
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

// The shot placing highlights, as hover would (see SegmentMapTarget), or nothing while it shows no guide. start is
// where the stations of the segment the guide names its shot on start among every station drawn.
export function placingTarget(
  guide: PlacingGuide | null,
  start = 0,
): SegmentMapTarget | undefined {
  return guide ? { shot: guide.shot + start } : undefined
}

// Placing after a click, or a finger's lift, at a point on the drawing, and the unsurveyed line it places, if any.
// Choosing the start, it commits the start the pointer chooses and goes on to aiming. Aiming, it commits the direction
// from the start to the pointer, places the line and ends placing. A click with no shot drawn, or on the start itself,
// which has no direction, does nothing. segmentStarts is startFrom's.
export function placingCommitted(
  placing: Placing,
  pointer: Point,
  points: Point[],
  scale: number,
  segmentStarts?: number[],
): { placing: Placing | null; placed: PlacedUnsurveyedLine | null } {
  if (placing.step === 'start') {
    const chosen = startFrom(pointer, points, scale, segmentStarts)
    return chosen === null
      ? { placing, placed: null }
      : {
          placing: { step: 'aim', start: chosen.start, pointer },
          placed: null,
        }
  }
  const direction = aimFrom(placing.start, pointer, points, scale)?.direction
  return direction === null || direction === undefined
    ? { placing, placed: null }
    : { placing: null, placed: { ...placing.start, direction } }
}
