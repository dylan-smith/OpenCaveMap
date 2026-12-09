import { lengthUnit, roundLength } from '../readings'
import type { RecordingSummary } from './api'
import { canTick } from './recordingSelection'

// What a recording's row shows besides its name and date: its number of shots, its total length and maximum depth,
// rounded as the segment list rounds them, and its mark when it's already imported into the project.
export function recordingCells(recording: RecordingSummary) {
  const unit = lengthUnit(recording.unitSystem)
  return {
    shots: String(recording.shotCount),
    length: `${roundLength(recording.totalLength, recording.unitSystem)} ${unit}`,
    maxDepth: `${roundLength(recording.maxDepth, recording.unitSystem)} ${unit}`,
    mark: recording.alreadyImported ? 'Already imported' : null,
  }
}

// The ids of the parts of a recording's row that describe its checkbox, unique on the page through prefix (the
// form's useId), and the checkbox's aria-describedby: the date field's helper text, which says the row needs a date,
// when the row can't be ticked for want of one, the mark when the recording is already imported, and the import's
// messages about the row when it has any.
export function recordingRowIds(
  prefix: string,
  recording: RecordingSummary,
  hasErrors: boolean,
) {
  const dateId = `${prefix}-date-${recording.position}`
  const errorsId = `${prefix}-errors-${recording.position}`
  const markId = `${prefix}-mark-${recording.position}`
  const describedBy = [
    canTick(recording) ? null : `${dateId}-helper-text`,
    recording.alreadyImported ? markId : null,
    hasErrors ? errorsId : null,
  ]
    .filter((part) => part !== null)
    .join(' ')
  return { dateId, errorsId, markId, describedBy: describedBy || undefined }
}
