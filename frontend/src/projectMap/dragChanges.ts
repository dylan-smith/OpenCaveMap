import type { LineMarkerDrop } from '../segments/map/lineMarkerDrag'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import type { UnsurveyedLineFrom } from '../segments/map/unsurveyedLineDrag'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import { wholeDrawing } from './wholeDrawing'

// Where a line marker is on the project map: its shot, by its id, and its position along it.
export type LineMarkerSpot = { shotId: number; position: number }

// Where the drawing of every segment has a line marker, which names the shot by its place among every segment's (see
// wholeDrawing). Null where there is no such shot.
export function lineMarkerSpot(
  laidOut: LaidOutSegment[],
  { shot, position }: LineMarkerDrop,
): LineMarkerSpot | null {
  const at = wholeDrawing(laidOut).stationAt(shot)
  const found = at?.segment.shots.at(at.station)
  return found ? { shotId: found.id, position } : null
}

// What a drag of a line marker changes of it: the shot it is on, which can be any segment's, and its position along it.
// Null where it is where the drag took it from, or on no shot.
export function lineMarkerChanges(
  _: ProjectMapSegment,
  to: LineMarkerSpot | null,
  from: LineMarkerSpot | null,
) {
  return to?.shotId === from?.shotId && to?.position === from?.position
    ? null
    : to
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
