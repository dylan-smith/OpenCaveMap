import type { UnitSystem } from '../projects/api'
import { unsurveyedLinePanel } from '../segments/entry/unsurveyedLinePanelState'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { unsurveyedLineKey } from './segmentMarks'
import { findItem } from './shotItems'
import type { MapChange } from './storedMap'
import type { SegmentUnsurveyedLine } from './unsurveyedLineAdding'
import type { UnsurveyedLineSaves } from './unsurveyedLineSaves'

// Saving the unsurveyed lines of the project map, each change through save as it is made (see unsurveyedLineSaves).
// placed adds one placed on the drawing (see useUnsurveyedLineAdding). panel is a segment map's own panel, open on
// popup's unsurveyed line (see useMapPopup), or null when none is. noteChanged holds its note as it is typed until
// closed, which saves it if it was changed. removed removes the line, and what was typed in its note with it. unitSystem
// is null while the map is loading.
export function useUnsurveyedLineEditing(
  unitSystem: UnitSystem | null,
  { popup, ...popups }: MapPopup,
  saves: UnsurveyedLineSaves,
  save: (change: MapChange) => void,
) {
  function openLine() {
    if (!popup || !unitSystem || !('unsurveyedLine' in popup.target)) {
      return null
    }
    const { segment, at } = popup
    const key = popup.target.unsurveyedLine
    const panel = unsurveyedLinePanel(listedSegment(segment, unitSystem), {
      key,
      at,
    })
    const found = findItem(segment, 'unsurveyedLines', key)
    return (
      panel &&
      found && {
        panel: { ...panel, note: popups.typedNote ?? panel.note },
        savedNote: panel.note,
        segment,
        found,
      }
    )
  }

  const open = openLine()

  return {
    placed: ({ segment, ...line }: SegmentUnsurveyedLine) => {
      const target = (id: number) => ({
        segment,
        target: { unsurveyedLine: unsurveyedLineKey(id) },
      })
      save(
        // Its panel may have been opened before the API gave it its id.
        saves.addition(segment, line, (id) =>
          popups.renamed(target(line.item.id), target(id)),
        ),
      )
    },
    panel: open?.panel ?? null,
    noteChanged: popups.noteTyped,
    removed: () => {
      popups.closed()
      if (open !== null) {
        save(saves.removal(open.segment, open.found))
      }
    },
    closed: () => {
      if (open !== null && open.panel.note !== open.savedNote) {
        save(saves.change(open.segment, open.found, { note: open.panel.note }))
      }
      popups.closed()
    },
  }
}
