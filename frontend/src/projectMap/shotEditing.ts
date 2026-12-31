import { useState } from 'react'
import type { UnitSystem } from '../projects/api'
import type { LineMarkerType } from '../segments/api'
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
import { lineMarkerSaves, newLineMarkerId } from './lineMarkerSaves'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { findLineMarker, lineMarkerKey } from './segmentMarks'
import type { SegmentTarget } from './segmentTarget'
import { targetRow } from './segmentTarget'
import {
  addLineMarker,
  changeLineMarker,
  changeShotType,
  removeLineMarker,
} from './shotChanges'
import type { MapChange } from './storedMap'

// Changing the shots of the project map and the line markers on them, from a segment map's own menu and panel, open
// on popup's item (see useMapPopup), each change saved through save as it is made. menu is an open shot's menu, whose
// typeChosen sets the shot's type, and whose lineMarkerChosen adds a line marker of a type where the shot was clicked,
// and opens its panel there at once. panel is an open line marker's panel, whose changed saves a color or a direction,
// and holds a note until closed, which saves it if it was changed. removed removes the line marker, and what was typed
// in its note with it. Each is null when it isn't open. unitSystem is null while the map is loading.
export function useShotEditing(
  projectId: number,
  unitSystem: UnitSystem | null,
  { popup, ...popups }: MapPopup,
  save: (change: MapChange) => void,
) {
  const [saves] = useState(() => lineMarkerSaves(projectId))
  const listed = popup && unitSystem && listedSegment(popup.segment, unitSystem)

  function openShot() {
    if (!popup || !unitSystem || !listed || !('shot' in popup.target)) {
      return null
    }
    const row = targetRow(popup, unitSystem)
    const menu =
      row === null
        ? null
        : shotMenu(listed, { row, at: popup.at, fraction: popup.fraction })
    return (
      menu && {
        menu,
        segment: popup.segment,
        shot: popup.target.shot,
        shotId: popup.segment.shots[popup.target.shot].id,
      }
    )
  }

  function openLineMarker() {
    if (!popup || !listed || !('lineMarker' in popup.target)) {
      return null
    }
    const key = popup.target.lineMarker
    const panel = lineMarkerPanel(listed, { key, at: popup.at })
    const found = findLineMarker(popup.segment, key)
    return (
      panel &&
      found && {
        panel: { ...panel, note: popups.typedNote ?? panel.note },
        savedNote: panel.note,
        lineMarker: found.lineMarker,
        // The station its shot runs from keeps its place in the drawing.
        anchorId: popup.segment.stations[found.shot].id,
      }
    )
  }

  const shot = openShot()
  const open = openLineMarker()

  function changeSaved(changes: LineMarkerChange) {
    if (open !== null) {
      const { lineMarker, anchorId } = open
      save({
        send: () => saves.changed(lineMarker, changes),
        shown: (last) =>
          changeLineMarker(last, saves.idOf(lineMarker.id), changes),
        anchorId,
        operation: 'replaceLineMarker',
        failedMessage: lineMarkerFailedMessage,
      })
    }
  }

  return {
    menu: shot?.menu ?? null,
    typeChosen: () => {
      popups.closed()
      if (shot !== null) {
        const { type } = shot.menu.item
        save({
          send: () => setShotType(projectId, shot.shotId, type),
          shown: (last) => changeShotType(last, shot.shotId, type),
          anchorId: shot.segment.stations[shot.shot].id,
          operation: 'setShotType',
          failedMessage: shotTypeFailedMessage,
        })
      }
    },
    lineMarkerChosen: (type: LineMarkerType) => {
      if (shot === null) {
        return
      }
      const { segment, shotId, menu } = shot
      const lineMarker: ShotLineMarker = {
        ...newLineMarkerValues(type, menu.fraction),
        id: newLineMarkerId(),
        shotId,
      }
      const target = (id: number): SegmentTarget => ({
        segment,
        target: { lineMarker: lineMarkerKey(id) },
      })
      save({
        send: () =>
          saves.added(lineMarker, (id) =>
            popups.renamed(target(lineMarker.id), target(id)),
          ),
        shown: (last) =>
          addLineMarker(last, {
            ...lineMarker,
            id: saves.idOf(lineMarker.id),
          }),
        anchorId: segment.stations[shot.shot].id,
        operation: 'createLineMarker',
        failedMessage: lineMarkerFailedMessage,
      })
      popups.opened(target(lineMarker.id), menu.at)
    },
    panel: open?.panel ?? null,
    changed: ({ note, ...changes }: LineMarkerChange) => {
      if (note === undefined) {
        changeSaved(changes)
      } else {
        popups.noteTyped(note)
      }
    },
    removed: () => {
      popups.closed()
      if (open !== null) {
        const { lineMarker, anchorId } = open
        save({
          send: () => saves.removed(lineMarker),
          shown: (last) => removeLineMarker(last, saves.idOf(lineMarker.id)),
          anchorId,
          operation: 'deleteLineMarker',
          failedMessage: lineMarkerFailedMessage,
        })
      }
    },
    closed: () => {
      if (open !== null && open.panel.note !== open.savedNote) {
        changeSaved({ note: open.panel.note })
      }
      popups.closed()
    },
  }
}
