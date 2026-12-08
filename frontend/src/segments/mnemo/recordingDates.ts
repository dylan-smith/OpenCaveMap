import type { RecordingSummary } from './api'

// The dates typed into the list's rows, which correct the device's dates before an import.

// The text typed into each row's date field, by the recording's position. An empty string is a cleared date.
export type EditedDates = Readonly<Record<number, string>>

// The recordings with the dates as edited, so that what can be ticked and what is sent follow the dates on screen.
export function datedRecordings(
  recordings: RecordingSummary[],
  dates: EditedDates,
): RecordingSummary[] {
  return recordings.map((recording) => {
    const typed = dates[recording.position]
    return typed === undefined
      ? recording
      : { ...recording, date: typed === '' ? null : typed }
  })
}

// The ticks and dates after the row at position's date is changed to value. A row whose date is cleared can't be
// imported, so it is unticked.
export function editDate(
  current: { ticked: ReadonlySet<number>; dates: EditedDates },
  position: number,
  value: string,
): { ticked: ReadonlySet<number>; dates: EditedDates } {
  const ticked = new Set(current.ticked)
  if (value === '') {
    ticked.delete(position)
  }
  return { ticked, dates: { ...current.dates, [position]: value } }
}
