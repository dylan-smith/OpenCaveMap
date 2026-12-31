import type { UnitSystem } from '../projects/api'
import { unsurveyedLinePanel } from '../segments/entry/unsurveyedLinePanelState'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { findItem } from './shotItems'

// The unsurveyed line whose panel is open, or null for none: what the panel shows, with the note being typed, its
// segment, the line as found there (see findItem), and noteChange, what closing the panel saves, or null when the note
// is as it was.
export function openUnsurveyedLine(
  popup: MapPopup['popup'],
  typedNote: string | null,
  unitSystem: UnitSystem | null,
) {
  if (!popup || !unitSystem || !('unsurveyedLine' in popup.target)) {
    return null
  }
  const { segment, target, at } = popup
  const panel = unsurveyedLinePanel(listedSegment(segment, unitSystem), {
    key: target.unsurveyedLine,
    at,
  })
  const found = findItem(segment, 'unsurveyedLines', target.unsurveyedLine)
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
