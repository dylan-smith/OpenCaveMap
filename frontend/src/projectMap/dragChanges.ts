import type { LineMarkerDrop } from '../segments/map/lineMarkerDrag'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import type { UnsurveyedLineFrom } from '../segments/map/unsurveyedLineDrag'
import type { LaidOutSegment } from './groupLayout'
import { wholeDrawing } from './wholeDrawing'

// What a drag on the drawing of the segments laid out changes of what it took, which can go to a shot of any segment.
// The drawing names a shot by its place among every segment's (see wholeDrawing), and the changes name it by its id.

function shotIdAt(laidOut: LaidOutSegment[], place: number) {
  const at = wholeDrawing(laidOut).stationAt(place)
  return at?.segment.shots.at(at.station)?.id ?? null
}

// What a drag of a line marker changes of it: the shot it is on and its position along it. Null where it is where the
// drag took it from, or there is no such shot.
export function lineMarkerChanges(
  laidOut: LaidOutSegment[],
  { shot, position }: LineMarkerDrop,
  from: LineMarkerDrop,
) {
  const shotId = shotIdAt(laidOut, shot)
  return shotId === null || (shot === from.shot && position === from.position)
    ? null
    : { shotId, position }
}

// What a drag of an unsurveyed line changes of it: its direction alone where its far end was dragged, and otherwise its
// place, the shot it is off and where beside it. So a line re-aimed while a move of it is still being saved doesn't save
// the move again when that fails. Null where it is as the drag took it, or there is no such shot.
export function unsurveyedLineChanges(
  laidOut: LaidOutSegment[],
  to: PlacedUnsurveyedLine,
  { line: from }: Pick<UnsurveyedLineFrom, 'line'>,
) {
  const shotId = shotIdAt(laidOut, to.shot)
  if (shotId === null) {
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
    : { shotId, position, offsetDistance, offsetDirection }
}
