import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import { arrowHeading, directionChoices } from './arrowWording'
import type { EntryMode } from './entryMode'
import { findLineMarker } from './lineMarkerDraft'
import type { LineMarkerChange } from './lineMarkerDraft'
import type { Draft } from './segmentDraft'

// Where an arrow's panel was opened: the arrow's key, and the place on the page it is anchored at.
export type PanelPlace = { arrow: string; at: Point }

// What an open arrow's panel shows: its heading, the arrow's direction, colour and note, the two directions it offers
// (see directionChoices), the row of the arrow's shot, and where it is anchored. Null when no panel is open, or its
// arrow has gone from the draft.
export function arrowPanel(draft: Draft | null, place: PanelPlace | null) {
  const found = draft && place && findLineMarker(draft, place.arrow)
  if (!draft || !place || !found) {
    return null
  }
  const { shot, lineMarker } = found
  return {
    arrow: lineMarker.key,
    shotRow: draft.shots[shot].key,
    heading: arrowHeading(draft, shot),
    direction: lineMarker.direction,
    colour: lineMarker.colour,
    note: lineMarker.note,
    directions: directionChoices(draft, shot),
    at: place.at,
  }
}

export type PanelContents = NonNullable<ReturnType<typeof arrowPanel>>

// The panel map mode opens on an arrow, to change or remove it. opened opens it on the arrow with this key, anchored at
// a place on the page: where an arrow was clicked or tapped, or where one was added. changed applies a change to the
// panel's arrow as it is made, through changeArrow (see changeLineMarker), and leaves the panel open. removed removes
// the arrow, through removeArrow, asking nothing, and closes the panel. closed closes it. The panel is map mode's, so
// any change of mode closes it, as it does the shot menu (see useShotMenu).
export function useArrowPanel(
  draft: Draft | null,
  mode: EntryMode,
  changeArrow: (arrow: string, changes: LineMarkerChange) => void,
  removeArrow: (arrow: string) => void,
) {
  const [place, setPlace] = useState<PanelPlace | null>(null)
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setPlace(null)
  }
  const panel = arrowPanel(draft, place)

  return {
    panel,
    opened: (arrow: string, at: Point) => setPlace({ arrow, at }),
    changed: (changes: LineMarkerChange) => {
      if (panel !== null) {
        changeArrow(panel.arrow, changes)
      }
    },
    removed: () => {
      if (panel !== null) {
        removeArrow(panel.arrow)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type ArrowPanelState = ReturnType<typeof useArrowPanel>
