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

let lastMarkerKey = 0

function nextMarkerKey() {
  lastMarkerKey += 1
  return `marker-${lastMarkerKey}`
}

export function toDraftLineMarkers(markers: LineMarker[]): DraftLineMarker[] {
  return markers.map((marker) => ({
    key: nextMarkerKey(),
    id: marker.id,
    position: marker.position,
    direction: marker.direction,
    colour: marker.colour,
    note: marker.note ?? '',
  }))
}

export function lineMarkersToSend(
  markers: DraftLineMarker[],
): LineMarkerRequest[] {
  return markers.map(({ id, position, direction, colour, note }) => ({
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
    key: nextMarkerKey(),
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
  marker: DraftLineMarker,
): Draft {
  return draft.shots.some((shot) => shot.key === shotKey)
    ? {
        ...draft,
        shots: draft.shots.map((shot) =>
          shot.key === shotKey
            ? { ...shot, lineMarkers: [...shot.lineMarkers, marker] }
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
