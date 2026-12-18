import type {
  UnsurveyedLine,
  UnsurveyedLinePlacement,
  UnsurveyedLineRequest,
} from '../api'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import type { MapUnsurveyedLine } from '../map/unsurveyedLinePlace'
import { draftKeys } from './draftKeys'
import type { Draft } from './segmentDraft'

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
  return {
    ...draft,
    shots: draft.shots.map((row, index) =>
      index === shot
        ? { ...row, unsurveyedLines: [...row.unsurveyedLines, line] }
        : row,
    ),
  }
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
