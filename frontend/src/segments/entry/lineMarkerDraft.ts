import type {
  LineMarker,
  LineMarkerColor,
  LineMarkerDirection,
  LineMarkerRequest,
  LineMarkerType,
} from '../api'
import type { LineMarkerDrop, LineMarkerStart } from '../map/lineMarkerDrag'
import type { MapLineMarker } from '../map/lineMarkerPlace'
import type { ListedSegment } from './denseRows'
import { draftKeys } from './draftKeys'
import type { Draft } from './segmentDraft'
import {
  changeOnShot,
  findOnShot,
  moveOnShot,
  removeFromShot,
} from './shotItems'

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

const nextLineMarkerKey = draftKeys('line-marker')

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
export function newLineMarkerValues(
  type: LineMarkerType,
  position: number,
): Omit<DraftLineMarker, 'key' | 'id'> {
  return {
    position,
    type,
    direction: type === 'arrow' ? 'towardsFrom' : null,
    color: 'red',
    note: '',
  }
}

export function newLineMarker(
  type: LineMarkerType,
  position: number,
): DraftLineMarker {
  return {
    ...newLineMarkerValues(type, position),
    key: nextLineMarkerKey(),
    id: null,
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

// The line marker with this key, as item, and its shot's position along the segment, or null where it has gone from
// the segment.
export function findLineMarker(segment: ListedSegment, key: string) {
  return findOnShot(segment, 'lineMarkers', key)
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
  return changeOnShot(draft, 'lineMarkers', key, changes)
}

// Removes the line marker with this key. One that has gone leaves the draft as it was.
export function removeLineMarker(draft: Draft, key: string): Draft {
  return removeFromShot(draft, 'lineMarkers', key)
}

// Moves the line marker with this key to where a drag dropped it, given where the drag took it from (see moveOnShot):
// along its own shot only its position changes. A cancelled drag is put back by a move to where it started.
export function moveLineMarker(
  draft: Draft,
  key: string,
  { shot, position }: LineMarkerDrop,
  start: LineMarkerStart,
): Draft {
  return moveOnShot(draft, 'lineMarkers', key, shot, { position }, start)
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
