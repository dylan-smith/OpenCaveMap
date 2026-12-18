import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { findLineMarker } from './lineMarkerDraft'
import type { LineMarkerChange } from './lineMarkerDraft'
import { directionChoices, lineMarkerHeading } from './lineMarkerWording'
import { useModeChange } from './modeChange'
import type { Draft } from './segmentDraft'

// Where a line marker's panel was opened: the line marker's key, and the place on the page it is anchored at.
export type PanelPlace = { lineMarker: string; at: Point }

// What an open line marker's panel shows: its heading, an arrow's direction with the two it offers (see
// directionChoices), or null for a line marker with none, the line marker's color and note, the row of its shot, and
// where it is anchored. Null when no panel is open, or its line marker has gone from the draft.
export function lineMarkerPanel(draft: Draft | null, place: PanelPlace | null) {
  const found = draft && place && findLineMarker(draft, place.lineMarker)
  if (!draft || !place || !found) {
    return null
  }
  const { shot, lineMarker } = found
  return {
    lineMarker: lineMarker.key,
    shotRow: draft.shots[shot].key,
    heading: lineMarkerHeading(draft, shot, lineMarker.type),
    direction:
      lineMarker.direction === null
        ? null
        : {
            value: lineMarker.direction,
            choices: directionChoices(draft, shot),
          },
    color: lineMarker.color,
    note: lineMarker.note,
    at: place.at,
  }
}

export type PanelContents = NonNullable<ReturnType<typeof lineMarkerPanel>>

// The panel map mode opens on a line marker, to change or remove it. opened opens it on the line marker with this key,
// anchored at a place on the page: where a line marker was clicked or tapped, or where one was added. changed applies a
// change to the panel's line marker as it is made, through updateLineMarker (see changeLineMarker), and leaves the panel
// open. removed removes the line marker, through deleteLineMarker, asking nothing, and closes the panel. closed closes
// it. The panel is map mode's, so any change of mode closes it (see useModeChange).
export function useLineMarkerPanel(
  draft: Draft | null,
  mode: EntryMode,
  updateLineMarker: (lineMarker: string, changes: LineMarkerChange) => void,
  deleteLineMarker: (lineMarker: string) => void,
) {
  const [place, setPlace] = useState<PanelPlace | null>(null)
  useModeChange(mode, () => setPlace(null))
  const panel = lineMarkerPanel(draft, place)

  return {
    panel,
    opened: (lineMarker: string, at: Point) => setPlace({ lineMarker, at }),
    changed: (changes: LineMarkerChange) => {
      if (panel !== null) {
        updateLineMarker(panel.lineMarker, changes)
      }
    },
    removed: () => {
      if (panel !== null) {
        deleteLineMarker(panel.lineMarker)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type LineMarkerPanelState = ReturnType<typeof useLineMarkerPanel>
