import type { RecordingSummary } from './api'
import type { EditedDates } from './recordingDates'

// Which rows of the list are ticked to import, by each recording's position in the file.

// Whether a recording's row can be ticked. A recording becomes a segment, which needs a survey date, so one whose
// device clock was unset can't be.
export function canTick(recording: RecordingSummary) {
  return recording.date !== null
}

// What "select all" ticks: every row that can be ticked and isn't already imported, so that "select all, Import"
// brings in only what's new. An already-imported row can still be ticked by hand.
export function selectAll(recordings: RecordingSummary[]): Set<number> {
  return new Set(
    recordings
      .filter((recording) => canTick(recording) && !recording.alreadyImported)
      .map((recording) => recording.position),
  )
}

// The ticks after the row at position is ticked or unticked.
export function toggleTick(
  ticked: ReadonlySet<number>,
  position: number,
): Set<number> {
  const next = new Set(ticked)
  if (!next.delete(position)) {
    next.add(position)
  }
  return next
}

// What the import form keeps about a list: its ticks, its dates as edited, and an import's messages about each row,
// by the recording's position, and about the import as a whole.
export type Selection = {
  // The list the ticks, dates and messages are for.
  recordings: RecordingSummary[]
  ticked: ReadonlySet<number>
  dates: EditedDates
  rowMessages: Record<number, string[]>
  messages: string[]
}

// A new list's selection: nothing ticked, the device's dates, and no messages.
export function blankSelection(recordings: RecordingSummary[]): Selection {
  return {
    recordings,
    ticked: new Set(),
    dates: {},
    rowMessages: {},
    messages: [],
  }
}

// The selection for a list: the one stored when it's for that list, or a blank one when the list has since been
// replaced by another file's.
export function selectionFor(
  stored: Selection,
  recordings: RecordingSummary[],
): Selection {
  return stored.recordings === recordings ? stored : blankSelection(recordings)
}
