import type { UnitSystem } from '../projects/api'
import type { MapPopup } from './mapPopup'
import type { MapChange } from './storedMap'
import type { SegmentUnsurveyedLine } from './unsurveyedLineAdding'
import { openUnsurveyedLine } from './unsurveyedLineEdits'
import type { UnsurveyedLineSaves } from './unsurveyedLineSaves'

// Saving the unsurveyed lines of the project map, each change through save as it is made (see unsurveyedLineSaves).
// placed adds one placed on the drawing (see useUnsurveyedLineAdding). panel is a segment map's own panel, open on
// popup's unsurveyed line (see useMapPopup), or null when none is. noteChanged holds its note as it is typed until
// closed, which saves it if it was changed. removed removes the line, and what was typed in its note with it.
// unitSystem is null while the map is loading.
export function useUnsurveyedLineEditing(
  unitSystem: UnitSystem | null,
  { popup, typedNote, ...popups }: MapPopup,
  saves: UnsurveyedLineSaves,
  save: (change: MapChange) => void,
) {
  const open = openUnsurveyedLine(popup, typedNote, unitSystem)

  return {
    placed: ({ segment, ...line }: SegmentUnsurveyedLine) =>
      save(saves.addition(segment, line)),
    panel: open?.panel ?? null,
    noteChanged: popups.noteTyped,
    removed: () => {
      popups.closed()
      if (open !== null) {
        save(saves.removal(open.segment, open.found))
      }
    },
    closed: () => {
      if (open?.noteChange) {
        save(saves.change(open.segment, open.found, open.noteChange))
      }
      popups.closed()
    },
  }
}
