import type { UnsurveyedLine, UnsurveyedLineRequest } from '../api'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import type { MapUnsurveyedLine } from '../map/unsurveyedLinePlace'
import type { Draft } from './segmentDraft'

// An unsurveyed line as it is being entered, held on the row of the shot it is off (see DraftShot), so it follows the
// shot wherever the shot goes. key identifies it to React, since one added here has no id until it's saved. Its values
// are as the API sent them (see UnsurveyedLine), the distance in the draft's unit system, and go back unchanged.
export type DraftUnsurveyedLine = {
  key: string
  id: number | null
  position: number
  offsetDistance: number
  offsetDirection: number
  direction: number
  note: string
}

let lastUnsurveyedLineKey = 0

function nextUnsurveyedLineKey() {
  lastUnsurveyedLineKey += 1
  return `unsurveyed-line-${lastUnsurveyedLineKey}`
}

export function toDraftUnsurveyedLines(
  unsurveyedLines: UnsurveyedLine[],
): DraftUnsurveyedLine[] {
  return unsurveyedLines.map((unsurveyedLine) => ({
    ...unsurveyedLine,
    key: nextUnsurveyedLineKey(),
    note: unsurveyedLine.note ?? '',
  }))
}

export function unsurveyedLinesToSend(
  unsurveyedLines: DraftUnsurveyedLine[],
): UnsurveyedLineRequest[] {
  return unsurveyedLines.map(
    ({ id, position, offsetDistance, offsetDirection, direction, note }) => ({
      id,
      position,
      offsetDistance,
      offsetDirection,
      direction,
      note,
    }),
  )
}

// Adds an unsurveyed line placed on the segment map to the shot at its position along the segment, after the others
// there, new and with no note. A shot the draft doesn't have leaves the draft as it was.
export function addUnsurveyedLine(
  draft: Draft,
  { shot, ...placed }: PlacedUnsurveyedLine,
): Draft {
  if (draft.shots[shot] === undefined) {
    return draft
  }
  const line = { ...placed, key: nextUnsurveyedLineKey(), id: null, note: '' }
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
    shot.unsurveyedLines.map(
      ({ key, position, offsetDistance, offsetDirection, direction }) => ({
        key,
        shot: index,
        position,
        offsetDistance,
        offsetDirection,
        direction,
      }),
    ),
  )
}
