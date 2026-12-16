import type {
  LineMarker,
  LineMarkerColour,
  LineMarkerDirection,
  LineMarkerRequest,
} from '../api'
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

// The line markers the segment map draws, each with its shot's position along the segment, shot by shot.
export function draftLineMarkers(draft: Draft): MapLineMarker[] {
  return draft.shots.flatMap((shot, index) =>
    shot.lineMarkers.map(({ position, direction, colour }) => ({
      shot: index,
      position,
      direction,
      colour,
    })),
  )
}
