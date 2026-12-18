import type { UnsurveyedLine, UnsurveyedLineRequest } from '../api'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import type { UnsurveyedLineFrom } from '../map/unsurveyedLineDrag'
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
  return withShotUnsurveyedLines(draft, shot, (lines) => [...lines, line])
}

// The unsurveyed line with this key and the position along the segment of the shot it is off, or null where the draft
// has none.
export function findUnsurveyedLine(draft: Draft, key: string) {
  for (const [shot, row] of draft.shots.entries()) {
    const line = row.unsurveyedLines.find((found) => found.key === key)
    if (line) {
      return { shot, line }
    }
  }
  return null
}

// The draft with the unsurveyed lines of the shot at this position along the segment changed.
function withShotUnsurveyedLines(
  draft: Draft,
  shot: number,
  change: (lines: DraftUnsurveyedLine[]) => DraftUnsurveyedLine[],
): Draft {
  return {
    ...draft,
    shots: draft.shots.map((row, index) =>
      index === shot
        ? { ...row, unsurveyedLines: change(row.unsurveyedLines) }
        : row,
    ),
  }
}

// Gives the unsurveyed line with this key a note, as typed, keeping its place among the others on its shot. The note it
// already has, or an unsurveyed line that has gone, leaves the draft as it was.
export function changeUnsurveyedLineNote(
  draft: Draft,
  key: string,
  note: string,
): Draft {
  const found = findUnsurveyedLine(draft, key)
  if (found === null || found.line.note === note) {
    return draft
  }
  return withShotUnsurveyedLines(draft, found.shot, (lines) =>
    lines.map((line) => (line.key === key ? { ...line, note } : line)),
  )
}

// Moves or re-aims the unsurveyed line with this key to where a drag left it, given where the drag took it from (see
// unsurveyedLineDragged). Off its own shot it keeps its place among the others there. Onto another shot it is added
// after the others there, except on the shot the drag took it from, where it goes back to its place among them, so a
// drag away and back leaves the draft as it was. It keeps its id and note, so a saved one moved to another shot is
// saved there. A move to where it already is, of an unsurveyed line that has gone, or to a shot the draft doesn't have,
// leaves the draft as it was. A cancelled drag is put back by a move to where it was.
export function moveUnsurveyedLine(
  draft: Draft,
  key: string,
  {
    shot,
    position,
    offsetDistance,
    offsetDirection,
    direction,
  }: PlacedUnsurveyedLine,
  from: UnsurveyedLineFrom,
): Draft {
  const found = findUnsurveyedLine(draft, key)
  if (found === null || draft.shots[shot] === undefined) {
    return draft
  }
  const { line } = found
  if (
    found.shot === shot &&
    line.position === position &&
    line.offsetDistance === offsetDistance &&
    line.offsetDirection === offsetDirection &&
    line.direction === direction
  ) {
    return draft
  }
  const moved = {
    ...line,
    position,
    offsetDistance,
    offsetDirection,
    direction,
  }
  if (found.shot === shot) {
    return withShotUnsurveyedLines(draft, shot, (lines) =>
      lines.map((each) => (each.key === key ? moved : each)),
    )
  }
  const taken = withShotUnsurveyedLines(draft, found.shot, (lines) =>
    lines.filter((each) => each.key !== key),
  )
  return withShotUnsurveyedLines(taken, shot, (lines) =>
    shot === from.shot
      ? [...lines.slice(0, from.order), moved, ...lines.slice(from.order)]
      : [...lines, moved],
  )
}

// Removes the unsurveyed line with this key. One that has gone leaves the draft as it was.
export function removeUnsurveyedLine(draft: Draft, key: string): Draft {
  const found = findUnsurveyedLine(draft, key)
  return found === null
    ? draft
    : withShotUnsurveyedLines(draft, found.shot, (lines) =>
        lines.filter((line) => line.key !== key),
      )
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
