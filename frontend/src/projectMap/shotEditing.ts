import { useState } from 'react'
import type { UnitSystem } from '../projects/api'
import type { LineMarkerType } from '../segments/api'
import type { LineMarkerChange } from '../segments/entry/lineMarkerDraft'
import { newLineMarkerId } from './lineMarkerSaves'
import type { LineMarkerSaves } from './lineMarkerSaves'
import type { MapPopup } from './mapPopup'
import { lineMarkerKey } from './segmentMarks'
import type { SegmentTarget } from './segmentTarget'
import {
  lineMarkerAddition,
  lineMarkerRemoval,
  lineMarkerReplacement,
  newShotLineMarker,
  openLineMarker,
  openShot,
  shotTypeChange,
} from './shotEdits'
import { shotTypeSaves } from './shotTypeSaves'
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
  { popup, typedNote, ...popups }: MapPopup,
  saves: LineMarkerSaves,
  save: (change: MapChange) => void,
) {
  const [saveType] = useState(() => shotTypeSaves(projectId))
  const shot = openShot(popup, unitSystem)
  const open = openLineMarker(popup, typedNote, unitSystem)

  return {
    menu: shot?.menu ?? null,
    typeChosen: () => {
      popups.closed()
      if (shot !== null) {
        save(shotTypeChange(shot, shot.menu.item.type, saveType))
      }
    },
    lineMarkerChosen: (type: LineMarkerType) => {
      if (popup === null || shot === null) {
        return
      }
      const { segment, at } = popup
      const { anchorId } = shot
      const lineMarker = newShotLineMarker(shot, type, newLineMarkerId())
      const target = (id: number): SegmentTarget => ({
        segment,
        target: { lineMarker: lineMarkerKey(id) },
      })
      save(
        lineMarkerAddition({ lineMarker, anchorId }, saves, (id) =>
          popups.renamed(target(lineMarker.id), target(id)),
        ),
      )
      popups.opened(target(lineMarker.id), at)
    },
    panel: open?.panel ?? null,
    changed: ({ note, ...changes }: LineMarkerChange) => {
      if (note !== undefined) {
        popups.noteTyped(note)
      } else if (open !== null) {
        save(lineMarkerReplacement(open, changes, saves))
      }
    },
    removed: () => {
      popups.closed()
      if (open !== null) {
        save(lineMarkerRemoval(open, saves))
      }
    },
    closed: () => {
      if (open?.noteChange) {
        save(lineMarkerReplacement(open, open.noteChange, saves))
      }
      popups.closed()
    },
  }
}
