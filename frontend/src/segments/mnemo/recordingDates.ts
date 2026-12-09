import type { RecordingSummary } from './api'

// The dates typed into the list's rows, which correct the device's dates before an import.

// The text typed into each row's date field, by the recording's position. An empty string is a cleared date.
export type EditedDates = Readonly<Record<number, string>>

// The recordings with the dates as edited, so that what is sent follows the dates on screen.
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

// The attribute that marks a row's date field with the recording's position.
export const datePositionAttribute = 'data-position'

// The positions of the rows in list whose date field says it holds a partly typed date. Only the field can tell one
// from a blank date, since neither has a value, and typing one fires no change.
export function incompleteDatePositions(list: ParentNode | null): number[] {
  if (list === null) {
    return []
  }
  return [
    ...list.querySelectorAll<HTMLInputElement>(
      `input[${datePositionAttribute}]`,
    ),
  ]
    .filter((field) => field.validity.badInput)
    .map((field) => Number(field.getAttribute(datePositionAttribute)))
}

// The dates after the row at position's date is changed to value. A row whose date is cleared stays ticked, and is
// imported with no survey date.
export function editDate(
  dates: EditedDates,
  position: number,
  value: string,
): EditedDates {
  return { ...dates, [position]: value }
}
