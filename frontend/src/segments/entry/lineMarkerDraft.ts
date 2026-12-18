import type {
  LineMarker,
  LineMarkerColor,
  LineMarkerDirection,
  LineMarkerRequest,
  LineMarkerType,
} from '../api'
import type { LineMarkerDrop, LineMarkerStart } from '../map/lineMarkerDrag'
import type { MapLineMarker } from '../map/lineMarkerPlace'
import type { Draft } from './segmentDraft'

// A line marker as it is being entered, held on its shot's row (see DraftShot), so it follows the shot wherever the
// shot goes. key identifies it to React, since one added here has no id until it's saved. position is a fraction along
// the shot (see LineMarker).
export type DraftLineMarker = {
  key: string
  id: number | null
  position: number
  type: LineMarkerType
  direction: LineMarkerDirection | null
  color: LineMarkerColor
  note: string
}

let lastLineMarkerKey = 0

function nextLineMarkerKey() {
  lastLineMarkerKey += 1
  return `line-marker-${lastLineMarkerKey}`
}

export function toDraftLineMarkers(
  lineMarkers: LineMarker[],
): DraftLineMarker[] {
  return lineMarkers.map((lineMarker) => ({
    key: nextLineMarkerKey(),
    id: lineMarker.id,
    position: lineMarker.position,
    type: lineMarker.type,
    direction: lineMarker.direction,
    color: lineMarker.color,
    note: lineMarker.note ?? '',
  }))
}

export function lineMarkersToSend(
  lineMarkers: DraftLineMarker[],
): LineMarkerRequest[] {
  return lineMarkers.map(({ id, position, type, direction, color, note }) => ({
    id,
    position,
    type,
    direction,
    color,
    note,
  }))
}

// A new line marker of this type is red with no note, and a new arrow points towards the station its shot runs from,
// until the surveyor changes it. A cookie or a REM points neither way.
export function newLineMarker(
  type: LineMarkerType,
  position: number,
): DraftLineMarker {
  return {
    key: nextLineMarkerKey(),
    id: null,
    position,
    type,
    direction: type === 'arrow' ? 'towardsFrom' : null,
    color: 'red',
    note: '',
  }
}

// Adds the line marker to the shot with this row key, after its others, so it is drawn over them. A shot that has gone
// from the draft leaves the draft as it was.
export function addLineMarker(
  draft: Draft,
  shotKey: string,
  lineMarker: DraftLineMarker,
): Draft {
  return draft.shots.some((shot) => shot.key === shotKey)
    ? {
        ...draft,
        shots: draft.shots.map((shot) =>
          shot.key === shotKey
            ? { ...shot, lineMarkers: [...shot.lineMarkers, lineMarker] }
            : shot,
        ),
      }
    : draft
}

// The line marker with this key, and its shot's position along the segment, or null where it has gone from the draft.
export function findLineMarker(draft: Draft, key: string) {
  for (const [shot, row] of draft.shots.entries()) {
    const lineMarker = row.lineMarkers.find((found) => found.key === key)
    if (lineMarker) {
      return { shot, lineMarker }
    }
  }
  return null
}

// What a line marker's panel changes of it.
export type LineMarkerChange = Partial<
  Pick<DraftLineMarker, 'direction' | 'color' | 'note'>
>

// Changes the line marker with this key, keeping its place among the others on its shot. A change to what it already
// is, or to a line marker that has gone, leaves the draft as it was.
export function changeLineMarker(
  draft: Draft,
  key: string,
  changes: LineMarkerChange,
): Draft {
  const found = findLineMarker(draft, key)
  if (
    found === null ||
    Object.entries(changes).every(
      ([field, value]) =>
        found.lineMarker[field as keyof LineMarkerChange] === value,
    )
  ) {
    return draft
  }
  return withShotLineMarkers(draft, found.shot, (lineMarkers) =>
    lineMarkers.map((lineMarker) =>
      lineMarker.key === key ? { ...lineMarker, ...changes } : lineMarker,
    ),
  )
}

// Removes the line marker with this key. One that has gone leaves the draft as it was.
export function removeLineMarker(draft: Draft, key: string): Draft {
  const found = findLineMarker(draft, key)
  return found === null
    ? draft
    : withShotLineMarkers(draft, found.shot, (lineMarkers) =>
        lineMarkers.filter((lineMarker) => lineMarker.key !== key),
      )
}

// Moves the line marker with this key to where a drag dropped it, given where the drag took it from. Along its own
// shot only its position changes, and it keeps its place among the others there. Onto another shot it is added after
// the others there, except on the shot the drag took it from, where it goes back to its place among them, so a drag
// away and back leaves the draft as it was. It keeps its id, so a saved one moved to another shot is saved there. A
// move to where it already is, of a line marker that has gone, or to a shot the draft doesn't have, leaves the draft as
// it was. A cancelled drag is put back by a move to where it started.
export function moveLineMarker(
  draft: Draft,
  key: string,
  { shot, position }: LineMarkerDrop,
  start: LineMarkerStart,
): Draft {
  const found = findLineMarker(draft, key)
  if (
    found === null ||
    draft.shots[shot] === undefined ||
    (found.shot === shot && found.lineMarker.position === position)
  ) {
    return draft
  }
  const moved = { ...found.lineMarker, position }
  if (found.shot === shot) {
    return withShotLineMarkers(draft, shot, (lineMarkers) =>
      lineMarkers.map((lineMarker) =>
        lineMarker.key === key ? moved : lineMarker,
      ),
    )
  }
  const taken = withShotLineMarkers(draft, found.shot, (lineMarkers) =>
    lineMarkers.filter((lineMarker) => lineMarker.key !== key),
  )
  return withShotLineMarkers(taken, shot, (lineMarkers) =>
    shot === start.shot
      ? [
          ...lineMarkers.slice(0, start.order),
          moved,
          ...lineMarkers.slice(start.order),
        ]
      : [...lineMarkers, moved],
  )
}

function withShotLineMarkers(
  draft: Draft,
  index: number,
  change: (lineMarkers: DraftLineMarker[]) => DraftLineMarker[],
): Draft {
  return {
    ...draft,
    shots: draft.shots.map((shot, at) =>
      at === index ? { ...shot, lineMarkers: change(shot.lineMarkers) } : shot,
    ),
  }
}

// The line markers the segment map draws, each with its shot's position along the segment, shot by shot.
export function draftLineMarkers(draft: Draft): MapLineMarker[] {
  return draft.shots.flatMap((shot, index) =>
    shot.lineMarkers.map(({ key, position, type, direction, color }) => ({
      key,
      shot: index,
      position,
      type,
      direction,
      color,
    })),
  )
}
