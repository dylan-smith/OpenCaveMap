import type {
  LineMarker,
  LineMarkerColour,
  LineMarkerDirection,
  LineMarkerRequest,
} from '../api'
import type { ArrowDrop, ArrowStart } from '../map/arrowDrag'
import type { MapLineMarker } from '../map/arrowPlace'
import type { Draft } from './segmentDraft'

// A line marker as it is being entered, held on its shot's row (see DraftShot), so it follows the shot wherever the
// shot goes. key identifies it to React, since one added here has no id until it's saved. position is a fraction along
// the shot (see LineMarker).
export type DraftLineMarker = {
  key: string
  id: number | null
  position: number
  direction: LineMarkerDirection
  colour: LineMarkerColour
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
    direction: lineMarker.direction,
    colour: lineMarker.colour,
    note: lineMarker.note ?? '',
  }))
}

export function lineMarkersToSend(
  lineMarkers: DraftLineMarker[],
): LineMarkerRequest[] {
  return lineMarkers.map(({ id, position, direction, colour, note }) => ({
    id,
    position,
    direction,
    colour,
    note,
  }))
}

// A new arrow is red and points towards the station its shot runs from, with no note, until the surveyor changes it.
export function newArrow(position: number): DraftLineMarker {
  return {
    key: nextLineMarkerKey(),
    id: null,
    position,
    direction: 'towardsFrom',
    colour: 'red',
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

// What an arrow's panel changes of it.
export type LineMarkerChange = Partial<
  Pick<DraftLineMarker, 'direction' | 'colour' | 'note'>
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

// Moves the line marker with this key to where a drag dropped it, which may be another shot, and after the others on
// that shot, so the one moved last is drawn over them. It keeps its id, so a saved one moved to another shot is saved
// there. A move to where it already is, of a line marker that has gone, or to a shot the draft doesn't have, leaves the
// draft as it was.
export function moveLineMarker(
  draft: Draft,
  key: string,
  { shot, position }: ArrowDrop,
): Draft {
  const found = findLineMarker(draft, key)
  if (
    found === null ||
    draft.shots[shot] === undefined ||
    (found.shot === shot && found.lineMarker.position === position)
  ) {
    return draft
  }
  return placeLineMarker(draft, found, shot, position, (lineMarkers, moved) => [
    ...lineMarkers,
    moved,
  ])
}

// Puts the line marker with this key back where a drag took it from: on its shot, at its position, and in its place
// among the others there. One already there, one that has gone, or a shot the draft doesn't have, leaves the draft as
// it was.
export function putBackLineMarker(
  draft: Draft,
  key: string,
  { shot, position, order }: ArrowStart,
): Draft {
  const found = findLineMarker(draft, key)
  if (
    found === null ||
    draft.shots[shot] === undefined ||
    (found.shot === shot &&
      found.lineMarker.position === position &&
      draft.shots[shot].lineMarkers[order]?.key === key)
  ) {
    return draft
  }
  return placeLineMarker(draft, found, shot, position, (lineMarkers, put) => [
    ...lineMarkers.slice(0, order),
    put,
    ...lineMarkers.slice(order),
  ])
}

// Takes a line marker found in the draft from its shot, and puts it at a position on the shot at this index, among the
// others there as place says.
function placeLineMarker(
  draft: Draft,
  found: { shot: number; lineMarker: DraftLineMarker },
  shot: number,
  position: number,
  place: (
    lineMarkers: DraftLineMarker[],
    placed: DraftLineMarker,
  ) => DraftLineMarker[],
): Draft {
  const taken = withShotLineMarkers(draft, found.shot, (lineMarkers) =>
    lineMarkers.filter((lineMarker) => lineMarker.key !== found.lineMarker.key),
  )
  return withShotLineMarkers(taken, shot, (lineMarkers) =>
    place(lineMarkers, { ...found.lineMarker, position }),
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
    shot.lineMarkers.map(({ key, position, direction, colour }) => ({
      key,
      shot: index,
      position,
      direction,
      colour,
    })),
  )
}
