import { lengthUnit, roundLength } from '../readings'
import type { RecordingSummary } from './api'
import { canTick } from './recordingSelection'

// What a recording's row shows besides its name: its date, or that it needs one when the device's clock was unset, its
// number of shots, and its total length and maximum depth, rounded as the segment list rounds them.
export function recordingCells(recording: RecordingSummary) {
  const unit = lengthUnit(recording.unitSystem)
  return {
    date: recording.date ?? 'Needs a survey date',
    shots: String(recording.shotCount),
    length: `${roundLength(recording.totalLength, recording.unitSystem)} ${unit}`,
    maxDepth: `${roundLength(recording.maxDepth, recording.unitSystem)} ${unit}`,
  }
}

// The ids of the parts of a recording's row that describe its checkbox, unique on the page through prefix (the
// form's useId), and the checkbox's aria-describedby: the date when the row can't be ticked for want of one, and the
// import's messages about the row when it has any.
export function recordingRowIds(
  prefix: string,
  recording: RecordingSummary,
  hasErrors: boolean,
) {
  const dateId = `${prefix}-date-${recording.position}`
  const errorsId = `${prefix}-errors-${recording.position}`
  const describedBy = [
    canTick(recording) ? null : dateId,
    hasErrors ? errorsId : null,
  ]
    .filter((part) => part !== null)
    .join(' ')
  return { dateId, errorsId, describedBy: describedBy || undefined }
}
