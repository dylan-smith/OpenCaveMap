import type { UnitSystem } from '../projects/api'
import type { LineMarkerType, ShotType } from '../segments/api'
import { newLineMarkerValues } from '../segments/entry/lineMarkerDraft'
import type { LineMarkerChange } from '../segments/entry/lineMarkerDraft'
import { lineMarkerPanel } from '../segments/entry/lineMarkerPanelState'
import { shotMenu } from '../segments/entry/shotMenuState'
import {
  lineMarkerFailedMessage,
  setShotType,
  shotTypeFailedMessage,
} from './api'
import type { ShotLineMarker } from './api'
import type { lineMarkerSaves } from './lineMarkerSaves'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { findLineMarker } from './segmentMarks'
import { targetRow } from './segmentTarget'
import {
  addLineMarker,
  changeLineMarker,
  changeShotType,
  removeLineMarker,
} from './shotChanges'
import type { MapChange } from './storedMap'

type Popup = MapPopup['popup']
type LineMarkerSaves = ReturnType<typeof lineMarkerSaves>

// The shot whose menu is open, or null for none: what the menu shows, the shot's id, and its anchor station's (see
// MapChange), the one the shot runs from.
export function openShot(popup: Popup, unitSystem: UnitSystem | null) {
  if (!popup || !unitSystem || !('shot' in popup.target)) {
    return null
  }
  const { segment, target, at, fraction } = popup
  const row = targetRow(popup)
  const menu =
    row === null
      ? null
      : shotMenu(listedSegment(segment, unitSystem), { row, at, fraction })
  return (
    menu && {
      menu,
      shotId: segment.shots[target.shot].id,
      anchorId: segment.stations[target.shot].id,
    }
  )
}

// The line marker whose panel is open, or null for none: what the panel shows, with the note being typed, the line
// marker, its shot's anchor station's id, and noteChange, what closing the panel saves, or null when the note is as it
// was.
export function openLineMarker(
  popup: Popup,
  typedNote: string | null,
  unitSystem: UnitSystem | null,
) {
  if (!popup || !unitSystem || !('lineMarker' in popup.target)) {
    return null
  }
  const { segment, target, at } = popup
  const panel = lineMarkerPanel(listedSegment(segment, unitSystem), {
    key: target.lineMarker,
    at,
  })
  const found = findLineMarker(segment, target.lineMarker)
  return (
    panel &&
    found && {
      panel: { ...panel, note: typedNote ?? panel.note },
      lineMarker: found.lineMarker,
      anchorId: segment.stations[found.shot].id,
      noteChange:
        typedNote === null || typedNote === panel.note
          ? null
          : { note: typedNote },
    }
  )
}

type OpenShot = NonNullable<ReturnType<typeof openShot>>
type OpenLineMarker = Pick<
  NonNullable<ReturnType<typeof openLineMarker>>,
  'lineMarker' | 'anchorId'
>

// A new line marker of this type where the open shot was clicked, with the id it has until it is stored.
export function newShotLineMarker(
  { menu, shotId }: OpenShot,
  type: LineMarkerType,
  id: number,
): ShotLineMarker {
  return { ...newLineMarkerValues(type, menu.fraction), id, shotId }
}

// Sets the shot's type. The changes to one shot's type are stored in the order they were made.
export function shotTypeChange(
  projectId: number,
  { shotId, anchorId }: Pick<OpenShot, 'shotId' | 'anchorId'>,
  type: ShotType,
): MapChange {
  return {
    send: () => setShotType(projectId, shotId, type),
    shown: (map) => changeShotType(map, shotId, type),
    anchorId,
    shotIds: [shotId],
    operation: 'setShotType',
    failedMessage: shotTypeFailedMessage,
  }
}

// Adds the line marker, calling stored with the id the API gives it.
export function lineMarkerAddition(
  { lineMarker, anchorId }: OpenLineMarker,
  saves: LineMarkerSaves,
  stored: (id: number) => void,
): MapChange {
  return {
    send: () => saves.added(lineMarker, stored),
    shown: (map) =>
      addLineMarker(map, { ...lineMarker, id: saves.idOf(lineMarker.id) }),
    anchorId,
    operation: 'createLineMarker',
    failedMessage: lineMarkerFailedMessage,
  }
}

export function lineMarkerReplacement(
  { lineMarker, anchorId }: OpenLineMarker,
  changes: LineMarkerChange,
  saves: LineMarkerSaves,
): MapChange {
  return {
    send: () => saves.changed(lineMarker, changes),
    shown: (map) => changeLineMarker(map, saves.idOf(lineMarker.id), changes),
    anchorId,
    operation: 'replaceLineMarker',
    failedMessage: lineMarkerFailedMessage,
  }
}

export function lineMarkerRemoval(
  { lineMarker, anchorId }: OpenLineMarker,
  saves: LineMarkerSaves,
): MapChange {
  return {
    send: () => saves.removed(lineMarker),
    shown: (map) => removeLineMarker(map, saves.idOf(lineMarker.id)),
    anchorId,
    operation: 'deleteLineMarker',
    failedMessage: lineMarkerFailedMessage,
  }
}
