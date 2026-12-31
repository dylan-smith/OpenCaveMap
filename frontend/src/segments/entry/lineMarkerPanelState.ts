import type { ListedSegment } from './denseRows'
import type { EntryMode } from './entryMode'
import { useMapItemPanel } from './itemPanelState'
import type { PanelPlace } from './itemPanelState'
import { findLineMarker } from './lineMarkerDraft'
import type { LineMarkerChange } from './lineMarkerDraft'
import { directionChoices, lineMarkerHeading } from './lineMarkerWording'
import type { Draft } from './segmentDraft'

// What an open line marker's panel shows: its heading, the line marker's key, an arrow's direction with the two it
// offers (see directionChoices), or null for a line marker with none, the line marker's color and note, the row of its
// shot, and where it is anchored. Null when no panel is open, or its line marker has gone from the segment.
export function lineMarkerPanel(
  segment: ListedSegment | null,
  place: PanelPlace | null,
) {
  const found = segment && place && findLineMarker(segment, place.key)
  if (!segment || !place || !found) {
    return null
  }
  const { shot, item: lineMarker } = found
  return {
    key: lineMarker.key,
    shotRow: segment.shots[shot].key,
    heading: lineMarkerHeading(segment, shot, lineMarker.type),
    direction:
      lineMarker.direction === null
        ? null
        : {
            value: lineMarker.direction,
            choices: directionChoices(segment, shot),
          },
    color: lineMarker.color,
    note: lineMarker.note,
    at: place.at,
  }
}

export type PanelContents = NonNullable<ReturnType<typeof lineMarkerPanel>>

// The panel map mode opens on a line marker (see useMapItemPanel), where a line marker was clicked or tapped, or where
// one was added, changing it through updateLineMarker (see changeLineMarker) and removing it through removeLineMarker.
export function useLineMarkerPanel(
  draft: Draft | null,
  mode: EntryMode,
  updateLineMarker: (lineMarker: string, changes: LineMarkerChange) => void,
  removeLineMarker: (lineMarker: string) => void,
) {
  return useMapItemPanel(
    draft,
    mode,
    lineMarkerPanel,
    updateLineMarker,
    removeLineMarker,
  )
}

export type LineMarkerPanelState = ReturnType<typeof useLineMarkerPanel>
