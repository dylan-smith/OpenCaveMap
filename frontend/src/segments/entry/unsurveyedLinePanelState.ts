import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'
import type { Draft } from './segmentDraft'
import { findUnsurveyedLine } from './unsurveyedLineDraft'
import {
  unsurveyedLineHeading,
  unsurveyedLinePlaceText,
} from './unsurveyedLineWording'

// Where an unsurveyed line's panel was opened: the line's key, and the place on the page it is anchored at.
export type UnsurveyedLinePanelPlace = { line: string; at: Point }

// What an open unsurveyed line's panel shows: its heading, how far the line is off the surveyed line and which way it
// heads, as text (see unsurveyedLinePlaceText), its note, the row of the shot it is off, and where it is anchored. Null
// when no panel is open, or its line has gone from the draft.
export function unsurveyedLinePanel(
  draft: Draft | null,
  place: UnsurveyedLinePanelPlace | null,
) {
  const found = draft && place && findUnsurveyedLine(draft, place.line)
  if (!draft || !place || !found) {
    return null
  }
  const { shot, line } = found
  return {
    line: line.key,
    shotRow: draft.shots[shot].key,
    heading: unsurveyedLineHeading(draft, shot),
    ...unsurveyedLinePlaceText(line, draft.unitSystem),
    note: line.note,
    at: place.at,
  }
}

export type UnsurveyedLinePanelContents = NonNullable<
  ReturnType<typeof unsurveyedLinePanel>
>

// The panel map mode opens on an unsurveyed line, to give it a note or remove it. opened opens it on the line with this
// key, anchored at the place on the page where it was clicked or tapped. noteChanged gives the panel's line a note as
// it is typed, through changeNote, and leaves the panel open. removed removes the line, through removeLine, asking
// nothing, and closes the panel. closed closes it. The panel is map mode's, so any change of mode closes it (see
// useModeChange).
export function useUnsurveyedLinePanel(
  draft: Draft | null,
  mode: EntryMode,
  changeNote: (line: string, note: string) => void,
  removeLine: (line: string) => void,
) {
  const [place, setPlace] = useState<UnsurveyedLinePanelPlace | null>(null)
  useModeChange(mode, () => setPlace(null))
  const panel = unsurveyedLinePanel(draft, place)

  return {
    panel,
    opened: (line: string, at: Point) => setPlace({ line, at }),
    noteChanged: (note: string) => {
      if (panel !== null) {
        changeNote(panel.line, note)
      }
    },
    removed: () => {
      if (panel !== null) {
        removeLine(panel.line)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type UnsurveyedLinePanelState = ReturnType<typeof useUnsurveyedLinePanel>
