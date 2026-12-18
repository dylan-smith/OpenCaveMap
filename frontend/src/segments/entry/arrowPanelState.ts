import { arrowHeading, directionChoices } from './arrowWording'
import type { EntryMode } from './entryMode'
import { findLineMarker } from './lineMarkerDraft'
import type { LineMarkerChange } from './lineMarkerDraft'
import { useMapItemPanel } from './itemPanelState'
import type { PanelPlace } from './itemPanelState'
import type { Draft } from './segmentDraft'

// What an open arrow's panel shows: its heading, the arrow's key, direction, color and note, the two directions it
// offers (see directionChoices), the row of the arrow's shot, and where it is anchored. Null when no panel is open, or
// its arrow has gone from the draft.
export function arrowPanel(draft: Draft | null, place: PanelPlace | null) {
  const found = draft && place && findLineMarker(draft, place.key)
  if (!draft || !place || !found) {
    return null
  }
  const { shot, item: lineMarker } = found
  return {
    key: lineMarker.key,
    shotRow: draft.shots[shot].key,
    heading: arrowHeading(draft, shot),
    direction: lineMarker.direction,
    color: lineMarker.color,
    note: lineMarker.note,
    directions: directionChoices(draft, shot),
    at: place.at,
  }
}

export type PanelContents = NonNullable<ReturnType<typeof arrowPanel>>

// The panel map mode opens on an arrow (see useMapItemPanel), where an arrow was clicked or tapped, or where one was
// added, changing it through changeArrow (see changeLineMarker) and removing it through removeArrow.
export function useArrowPanel(
  draft: Draft | null,
  mode: EntryMode,
  changeArrow: (arrow: string, changes: LineMarkerChange) => void,
  removeArrow: (arrow: string) => void,
) {
  return useMapItemPanel(draft, mode, arrowPanel, changeArrow, removeArrow)
}

export type ArrowPanelState = ReturnType<typeof useArrowPanel>
