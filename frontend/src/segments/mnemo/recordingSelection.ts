import type { RecordingSummary } from './api'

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
