import { incompleteDateMessage } from '../surveyDate'
import type { ImportErrors, RecordingChoice, RecordingSummary } from './api'

// What an import sends, and where the API's messages about it go.

// The ticked rows, in file order, each with the survey date its segment gets, or null when it has none.
export function importChoices(
  recordings: RecordingSummary[],
  ticked: ReadonlySet<number>,
): RecordingChoice[] {
  return recordings
    .filter((recording) => ticked.has(recording.position))
    .map((recording) => ({
      position: recording.position,
      surveyDate: recording.date,
    }))
}

// A row's date field holds no value until its day, month and year are all typed, so a partly typed date would be sent
// as no survey date. incomplete holds the positions of the rows whose field says its date is partly typed. Each of
// those that is ticked gets a message on its row, and the import isn't sent; an unticked one doesn't matter. Returns
// null when none is ticked. A blank date is imported as no survey date.
export function incompleteDateMessages(
  ticked: ReadonlySet<number>,
  incomplete: number[],
): Record<number, string[]> | null {
  const rows = incomplete.filter((position) => ticked.has(position))
  return rows.length === 0
    ? null
    : Object.fromEntries(
        rows.map((position) => [position, [incompleteDateMessage]]),
      )
}

// The API keys a message about a choice by its index in what was sent (recordings[1].surveyDate,
// recordings[0].shots[2].distance), so it's put on the row of the recording at that choice's position. Any other
// message is about the import as a whole.
export function importMessages(
  errors: ImportErrors,
  sent: RecordingChoice[],
): { rows: Record<number, string[]>; other: string[] } {
  const rows: Record<number, string[]> = {}
  const other: string[] = []

  for (const [key, messages] of Object.entries(errors)) {
    const index = /^recordings\[(\d+)\]/.exec(key)?.[1]
    const choice = index === undefined ? undefined : sent[Number(index)]
    if (choice === undefined) {
      other.push(...messages)
    } else {
      rows[choice.position] = [...(rows[choice.position] ?? []), ...messages]
    }
  }

  return { rows, other }
}
