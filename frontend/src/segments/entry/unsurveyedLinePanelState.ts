import type { ListedSegment } from './denseRows'
import type { EntryMode } from './entryMode'
import { useMapItemPanel } from './itemPanelState'
import type { PanelPlace } from './itemPanelState'
import type { Draft } from './segmentDraft'
import { findUnsurveyedLine } from './unsurveyedLineDraft'
import {
  unsurveyedLineHeading,
  unsurveyedLinePlaceText,
} from './unsurveyedLineWording'

// What an open unsurveyed line's panel shows: its heading, the line's key, how far it is off the surveyed line and
// which way it heads, as text (see unsurveyedLinePlaceText), its note, the row of the shot it is off, and where it is
// anchored. Null when no panel is open, or its line has gone from the segment.
export function unsurveyedLinePanel(
  segment: ListedSegment | null,
  place: PanelPlace | null,
) {
  const found = segment && place && findUnsurveyedLine(segment, place.key)
  if (!segment || !place || !found) {
    return null
  }
  const { shot, item: line } = found
  return {
    key: line.key,
    shotRow: segment.shots[shot].key,
    heading: unsurveyedLineHeading(segment, shot),
    ...unsurveyedLinePlaceText(line, segment.unitSystem),
    note: line.note,
    at: place.at,
  }
}

export type UnsurveyedLinePanelContents = NonNullable<
  ReturnType<typeof unsurveyedLinePanel>
>

// The panel map mode opens on an unsurveyed line where it was clicked or tapped (see useMapItemPanel), giving it a note
// as it is typed through changeNote and removing it through removeLine.
export function useUnsurveyedLinePanel(
  draft: Draft | null,
  mode: EntryMode,
  changeNote: (line: string, note: string) => void,
  removeLine: (line: string) => void,
) {
  return useMapItemPanel(
    draft,
    mode,
    unsurveyedLinePanel,
    changeNote,
    removeLine,
  )
}

export type UnsurveyedLinePanelState = ReturnType<typeof useUnsurveyedLinePanel>
