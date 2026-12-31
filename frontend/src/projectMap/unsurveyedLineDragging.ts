import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import type { UnsurveyedLineFrom } from '../segments/map/unsurveyedLineDrag'
import type { ProjectMapSegment } from './api'
import { useItemDragging } from './itemDragging'
import type { MapChange } from './storedMap'
import type { UnsurveyedLineSaves } from './unsurveyedLineSaves'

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

// Dragging the unsurveyed lines of the project map, by the start to move one and by the far end to re-aim it (see
// useItemDragging).
export function useUnsurveyedLineDragging(
  segments: ProjectMapSegment[],
  saves: UnsurveyedLineSaves,
  save: (change: MapChange) => void,
) {
  return useItemDragging(segments, saves, unsurveyedLineChanges, save)
}
