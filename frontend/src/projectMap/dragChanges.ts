import type { LineMarkerDrop } from '../segments/map/lineMarkerDrag'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import type { UnsurveyedLineFrom } from '../segments/map/unsurveyedLineDrag'
import type { ProjectMapSegment } from './api'

// What a drag of a line marker changes of it: the shot of its segment it is on and its position along it. Null where it
// is where the drag took it from, or the segment has no such shot.
export function lineMarkerChanges(
  segment: ProjectMapSegment,
  { shot, position }: LineMarkerDrop,
  from: LineMarkerDrop,
) {
  return shot >= segment.shots.length ||
    (shot === from.shot && position === from.position)
    ? null
    : { shotId: segment.shots[shot].id, position }
}

// What a drag of an unsurveyed line changes of it: its direction alone where its far end was dragged, and otherwise its
// place, the shot of its segment it is off and where beside it. So a line re-aimed while a move of it is still being
// saved doesn't save the move again when that fails. Null where it is as the drag took it, or the segment has no such
// shot.
export function unsurveyedLineChanges(
  segment: ProjectMapSegment,
  to: PlacedUnsurveyedLine,
  { line: from }: Pick<UnsurveyedLineFrom, 'line'>,
) {
  if (to.shot >= segment.shots.length) {
    return null
  }
  if (to.direction !== from.direction) {
    return { direction: to.direction }
  }
  const { shot, position, offsetDistance, offsetDirection } = to
  return shot === from.shot &&
    position === from.position &&
    offsetDistance === from.offsetDistance &&
    offsetDirection === from.offsetDirection
    ? null
    : {
        shotId: segment.shots[shot].id,
        position,
        offsetDistance,
        offsetDirection,
      }
}
