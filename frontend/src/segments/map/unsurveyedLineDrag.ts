import { compassDirection, nearestPoint, offsetFrom } from './nearestPoint'
import type { PlacedUnsurveyedLine, PlacingGuide } from './placingSteps'
import type { UnsurveyedLineAt } from './pointerTarget'
import { distance } from './shotFraction'
import type { Point } from './stationPositions'
import { stubEnd } from './unsurveyedLinePlace'

// Where an unsurveyed line was as a drag took it: where it is kept (see PlacedUnsurveyedLine), and order, its place
// among the unsurveyed lines off its shot, counting from 0.
export type UnsurveyedLineFrom = PlacedUnsurveyedLine & { order: number }

// What a drag of an unsurveyed line reports: moved for each move, to where it now is, with where the drag took it
// from. A drag cancelled after the line has moved reports a move back to where it was. A drag that ends as its pointer
// is lifted keeps the last move.
export type UnsurveyedLineMoves = {
  moved: (
    line: string,
    to: PlacedUnsurveyedLine,
    from: UnsurveyedLineFrom,
  ) => void
}

// An unsurveyed line a drag can take: its key, where its stub is drawn, and where it is kept.
export type DraggableUnsurveyedLine = UnsurveyedLineAt & {
  from: UnsurveyedLineFrom
}

// An unsurveyed line a press has taken: its key, where it was, which end of its stub was taken, its start, which moves
// it, or its far end, which re-aims it, where its start was drawn, and how far that end was from the pointer, all in
// the drawing's units.
export type UnsurveyedLineGrab = {
  unsurveyedLine: string
  from: UnsurveyedLineFrom
  end: 'start' | 'far'
  start: Point
  offset: Point
}

// Where an unsurveyed line a drag took was kept, without its order.
function placedFrom({
  shot,
  position,
  offsetDistance,
  offsetDirection,
  direction,
}: UnsurveyedLineFrom): PlacedUnsurveyedLine {
  return { shot, position, offsetDistance, offsetDirection, direction }
}

// What a press on an unsurveyed line's stub takes, given where the pointer is: its start where the pointer is at least
// as near the start as the far end, and otherwise its far end.
export function unsurveyedLineGrab(
  pointer: Point,
  { key, start, end, from }: DraggableUnsurveyedLine,
): UnsurveyedLineGrab {
  const taken =
    distance(pointer, start) <= distance(pointer, end) ? 'start' : 'far'
  const at = taken === 'start' ? start : end
  return {
    unsurveyedLine: key,
    from,
    end: taken,
    start,
    offset: { x: at.x - pointer.x, y: at.y - pointer.y },
  }
}

// Where a drag of an unsurveyed line leaves it with the pointer at a point, given where each station is drawn and
// scale, how many of the drawing's units one of the readings' is (see drawingScale), and what placing's guide shows
// meanwhile (see PlacingGuide). The end taken is kept as far from the pointer as it was when taken, so it moves by what
// the pointer moved. A drag of its start moves it there, beside the point on the surveyed line nearest it, on whichever
// shot that is, and keeps its direction. A drag of its far end turns it to head from its start towards there, and
// keeps its place. Null where no shot is drawn, and for a far end on the start, which has no direction.
export function unsurveyedLineDragged(
  { from, end, start, offset }: UnsurveyedLineGrab,
  pointer: Point,
  points: Point[],
  scale: number,
): { to: PlacedUnsurveyedLine; guide: PlacingGuide } | null {
  const at = { x: pointer.x + offset.x, y: pointer.y + offset.y }
  if (end === 'far') {
    const direction = compassDirection(start, at)
    return direction === null
      ? null
      : {
          to: { ...placedFrom(from), direction },
          guide: {
            step: 'aim',
            shot: from.shot,
            start,
            aim: { pointer: at, end: stubEnd(start, direction), direction },
          },
        }
  }
  const nearest = nearestPoint(at, points)
  if (nearest === null) {
    return null
  }
  const offsetAt = offsetFrom(nearest.at, at, scale)
  return {
    to: {
      shot: nearest.shot,
      position: nearest.position,
      ...offsetAt,
      direction: from.direction,
    },
    guide: {
      step: 'start',
      shot: nearest.shot,
      nearest: nearest.at,
      pointer: at,
      offsetDistance: offsetAt.offsetDistance,
    },
  }
}
