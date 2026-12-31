import type {
  UnsurveyedLine,
  UnsurveyedLinePlacement,
  UnsurveyedLineRequest,
} from '../api'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import type { UnsurveyedLineFrom } from '../map/unsurveyedLineDrag'
import type { MapUnsurveyedLine } from '../map/unsurveyedLinePlace'
import type { ListedSegment } from './denseRows'
import { draftKeys } from './draftKeys'
import type { Draft } from './segmentDraft'
import {
  changeOnShot,
  findOnShot,
  moveOnShot,
  removeFromShot,
  withShotItems,
} from './shotItems'

// An unsurveyed line as it is being entered, held on the row of the shot it is off (see DraftShot), so it follows the
// shot wherever the shot goes. key identifies it to React, since one added here has no id until it's saved. Its
// placement is as the API sent it (see UnsurveyedLine), the distance in the draft's unit system, and goes back
// unchanged.
export type DraftUnsurveyedLine = UnsurveyedLinePlacement & {
  key: string
  id: number | null
  note: string
}

const nextUnsurveyedLineKey = draftKeys('unsurveyed-line')

// The placement of a line, without whatever else it carries.
function placementOf({
  position,
  offsetDistance,
  offsetDirection,
  direction,
}: UnsurveyedLinePlacement): UnsurveyedLinePlacement {
  return { position, offsetDistance, offsetDirection, direction }
}

export function toDraftUnsurveyedLines(
  unsurveyedLines: UnsurveyedLine[],
): DraftUnsurveyedLine[] {
  return unsurveyedLines.map((unsurveyedLine) => ({
    ...placementOf(unsurveyedLine),
    key: nextUnsurveyedLineKey(),
    id: unsurveyedLine.id,
    note: unsurveyedLine.note ?? '',
  }))
}

export function unsurveyedLinesToSend(
  unsurveyedLines: DraftUnsurveyedLine[],
): UnsurveyedLineRequest[] {
  return unsurveyedLines.map((unsurveyedLine) => ({
    ...placementOf(unsurveyedLine),
    id: unsurveyedLine.id,
    note: unsurveyedLine.note,
  }))
}

// Adds an unsurveyed line placed on the segment map to the shot at its position along the segment, after the others
// there, new and with no note. A shot the draft doesn't have leaves the draft as it was.
export function addUnsurveyedLine(
  draft: Draft,
  placed: PlacedUnsurveyedLine,
): Draft {
  const { shot } = placed
  if (draft.shots[shot] === undefined) {
    return draft
  }
  const line: DraftUnsurveyedLine = {
    ...placementOf(placed),
    key: nextUnsurveyedLineKey(),
    id: null,
    note: '',
  }
  return withShotItems(draft, 'unsurveyedLines', shot, (lines) => [
    ...lines,
    line,
  ])
}

// The unsurveyed line with this key, as item, and the position along the segment of the shot it is off, or null where
// the segment has none.
export function findUnsurveyedLine(segment: ListedSegment, key: string) {
  return findOnShot(segment, 'unsurveyedLines', key)
}

// Gives the unsurveyed line with this key a note, as typed, keeping its place among the others on its shot. The note it
// already has, or an unsurveyed line that has gone, leaves the draft as it was.
export function changeUnsurveyedLineNote(
  draft: Draft,
  key: string,
  note: string,
): Draft {
  return changeOnShot(draft, 'unsurveyedLines', key, { note })
}

// Moves or re-aims the unsurveyed line with this key to where a drag left it, given where the drag took it from (see
// unsurveyedLineDragged and moveOnShot): it takes the new placement, and keeps its id and note. A cancelled drag is put
// back by a move to where it was.
export function moveUnsurveyedLine(
  draft: Draft,
  key: string,
  to: PlacedUnsurveyedLine,
  from: UnsurveyedLineFrom,
): Draft {
  return moveOnShot(draft, 'unsurveyedLines', key, to.shot, placementOf(to), {
    shot: from.line.shot,
    order: from.order,
  })
}

// Removes the unsurveyed line with this key. One that has gone leaves the draft as it was.
export function removeUnsurveyedLine(draft: Draft, key: string): Draft {
  return removeFromShot(draft, 'unsurveyedLines', key)
}

// The unsurveyed lines the segment map draws, each with the position along the segment of the shot it is off, shot by
// shot.
export function draftUnsurveyedLines(draft: Draft): MapUnsurveyedLine[] {
  return draft.shots.flatMap((shot, index) =>
    shot.unsurveyedLines.map((unsurveyedLine) => ({
      ...placementOf(unsurveyedLine),
      key: unsurveyedLine.key,
      shot: index,
    })),
  )
}
