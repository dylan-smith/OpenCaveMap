import type { ImportErrors, RecordingChoice, RecordingSummary } from './api'
import { canTick } from './recordingSelection'

// What an import sends, and where the API's messages about it go.

// The ticked rows that can be imported, in file order, each with the survey date its segment gets.
export function importChoices(
  recordings: RecordingSummary[],
  ticked: ReadonlySet<number>,
): RecordingChoice[] {
  return recordings
    .filter((recording) => ticked.has(recording.position) && canTick(recording))
    .map((recording) => ({
      position: recording.position,
      // canTick has checked that there is a date.
      surveyDate: recording.date as string,
    }))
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
