import type { UnitSystem } from '../projects/api'
import type { ListedSegment } from '../segments/entry/denseRows'
import type { PanelPlace } from '../segments/entry/itemPanelState'
import type { SegmentMapTarget } from '../segments/map/pointerTarget'
import type { ProjectMapSegment } from './api'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { findItem } from './shotItems'
import type { ShotList } from './shotItems'
import type { MapChange } from './storedMap'

// The key of the item of this list that a target is, or null for a target that isn't one.
function itemKey(target: SegmentMapTarget, list: ShotList) {
  if (list === 'lineMarkers') {
    return 'lineMarker' in target ? target.lineMarker : null
  }
  return 'unsurveyedLine' in target ? target.unsurveyedLine : null
}

// The item of a list, a line marker or an unsurveyed line, whose panel is open, or null for none: what the panel shows,
// from panelOf, a segment map's own, with the note being typed, its segment, the item as found there (see findItem),
// and noteChange, what closing the panel saves, or null when the note is as it was.
export function openItem<L extends ShotList, P extends { note: string }>(
  popup: MapPopup['popup'],
  typedNote: string | null,
  unitSystem: UnitSystem | null,
  list: L,
  panelOf: (segment: ListedSegment, place: PanelPlace) => P | null,
) {
  const key = popup && itemKey(popup.target, list)
  if (!popup || !unitSystem || key === null) {
    return null
  }
  const { segment, at } = popup
  const panel = panelOf(listedSegment(segment, unitSystem), { key, at })
  const found = findItem(segment, list, key)
  return (
    panel &&
    found && {
      panel: { ...panel, note: typedNote ?? panel.note },
      segment,
      found,
      noteChange:
        typedNote === null || typedNote === panel.note
          ? null
          : { note: typedNote },
    }
  )
}

// What the panel of an open item (see openItem) does the same for every kind of item: removed closes it and removes the
// item, and what was typed in its note with it, and closed closes it and saves the note if it was changed.
export function panelEnds<F>(
  open: {
    segment: ProjectMapSegment
    found: F
    noteChange: { note: string } | null
  } | null,
  closePopup: () => void,
  saves: {
    change: (
      segment: ProjectMapSegment,
      found: F,
      changes: { note: string },
    ) => MapChange
    removal: (segment: ProjectMapSegment, found: F) => MapChange
  },
  save: (change: MapChange) => void,
) {
  return {
    removed: () => {
      closePopup()
      if (open !== null) {
        save(saves.removal(open.segment, open.found))
      }
    },
    closed: () => {
      if (open?.noteChange) {
        save(saves.change(open.segment, open.found, open.noteChange))
      }
      closePopup()
    },
  }
}
