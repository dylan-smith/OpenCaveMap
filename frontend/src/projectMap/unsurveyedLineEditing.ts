import type { UnitSystem } from '../projects/api'
import { unsurveyedLinePanel } from '../segments/entry/unsurveyedLinePanelState'
import type { MapPopup } from './mapPopup'
import { openItem, panelEnds } from './openItem'
import type { SegmentUnsurveyedLine } from './segmentPlacing'
import type { MapChange } from './storedMap'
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
  const open = openItem(
    popup,
    typedNote,
    unitSystem,
    'unsurveyedLines',
    unsurveyedLinePanel,
  )

  return {
    placed: ({ segment, ...line }: SegmentUnsurveyedLine) =>
      save(saves.addition(segment, line)),
    panel: open?.panel ?? null,
    noteChanged: popups.noteTyped,
    ...panelEnds(open, popups.closed, saves, save),
  }
}
