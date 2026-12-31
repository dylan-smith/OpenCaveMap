import type { UnitSystem } from '../projects/api'
import type { LineMarkerType } from '../segments/api'
import { newLineMarkerValues } from '../segments/entry/lineMarkerDraft'
import type { LineMarkerChange } from '../segments/entry/lineMarkerDraft'
import { lineMarkerPanel } from '../segments/entry/lineMarkerPanelState'
import { shotMenu } from '../segments/entry/shotMenuState'
import { setShotType, shotTypeFailedMessage } from './api'
import type { ShotLineMarker } from './api'
import { newItemId } from './itemSaves'
import type { LineMarkerSaves } from './lineMarkerSaves'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { lineMarkerKey } from './segmentMarks'
import type { SegmentTarget } from './segmentTarget'
import { targetRow } from './segmentTarget'
import { changeShotType } from './shotChanges'
import { findItem } from './shotItems'
import type { MapChange } from './storedMap'

// Changing the shots of the project map and the line markers on them, from a segment map's own menu and panel, open
// on popup's item (see useMapPopup), each change saved through save as it is made, a line marker's by saves (see
// lineMarkerSaves). menu is an open shot's menu, whose
// typeChosen sets the shot's type, and whose lineMarkerChosen adds a line marker of a type where the shot was clicked,
// and opens its panel there at once. panel is an open line marker's panel, whose changed saves a color or a direction,
// and holds a note until closed, which saves it if it was changed. removed removes the line marker, and what was typed
// in its note with it. Each is null when it isn't open. unitSystem is null while the map is loading.
export function useShotEditing(
  projectId: number,
  unitSystem: UnitSystem | null,
  { popup, ...popups }: MapPopup,
  saves: LineMarkerSaves,
  save: (change: MapChange) => void,
) {
  const listed = popup && unitSystem && listedSegment(popup.segment, unitSystem)

  function openShot() {
    if (!popup || !listed || !('shot' in popup.target)) {
      return null
    }
    const row = targetRow(popup)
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
    const found = findItem(popup.segment, 'lineMarkers', key)
    return (
      panel &&
      found && {
        panel: { ...panel, note: popups.typedNote ?? panel.note },
        savedNote: panel.note,
        segment: popup.segment,
        found,
      }
    )
  }

  const shot = openShot()
  const open = openLineMarker()

  function changeSaved(changes: LineMarkerChange) {
    if (open !== null) {
      save(saves.change(open.segment, open.found, changes))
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
        id: newItemId(),
        shotId,
      }
      const target = (id: number): SegmentTarget => ({
        segment,
        target: { lineMarker: lineMarkerKey(id) },
      })
      save(
        saves.addition(segment, { item: lineMarker, shot: shot.shot }, (id) =>
          popups.renamed(target(lineMarker.id), target(id)),
        ),
      )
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
        save(saves.removal(open.segment, open.found))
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
