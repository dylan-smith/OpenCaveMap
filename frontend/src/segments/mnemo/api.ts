import { apiFetch } from '../../api/client'
import { ApiError } from '../../api/errors'
import type { ValidationProblem } from '../../api/errors'
import { apiBaseUrl } from '../../config'
import type { UnitSystem } from '../../projects/api'
import type { SegmentReadings } from '../map/stationPositions'

// A recording in a Mnemo file, as the API lists it. position is its place in the file's list, from 0. date is
// YYYY-MM-DD, or null when the device's clock was unset. totalLength and maxDepth are in unitSystem, the project's,
// unrounded. alreadyImported is true when a segment in the project was imported from this recording. readings are those
// importing it would give its segment, in unitSystem and unrounded, which its thumbnail segment map is drawn from.
export type RecordingSummary = {
  position: number
  name: string
  date: string | null
  shotCount: number
  totalLength: number
  maxDepth: number
  unitSystem: UnitSystem
  alreadyImported: boolean
  readings: SegmentReadings
}

// The recordings in the file, in the order they were recorded. Returns null when there's no project with this id. A
// file the API refuses is thrown as an ApiError with its message.
export async function listRecordings(
  projectId: number,
  file: File,
): Promise<RecordingSummary[] | null> {
  const form = new FormData()
  form.append('file', file)
  const response = await apiFetch(
    `${apiBaseUrl}/api/projects/${projectId}/segments/mnemo/recordings`,
    { method: 'POST', body: form },
  )
  if (response.status === 404) {
    return null
  }
  if (response.status === 400) {
    const problem = (await response.json()) as ValidationProblem
    throw new ApiError(
      400,
      problem.errors?.file?.[0] ?? "This file can't be read.",
    )
  }
  if (!response.ok) {
    throw new Error('Unable to read the file.')
  }
  return (await response.json()) as RecordingSummary[]
}

// A recording to import: its position in the file's list and the survey date its segment gets, YYYY-MM-DD, or null
// when it has none.
export type RecordingChoice = {
  position: number
  surveyDate: string | null
}

// The API's messages when it refuses an import, keyed by the path of what each is about: recordings[i].surveyDate,
// recordings[i].shots[j].distance and so on, where i is the choice's index in what was sent, or recordings or file
// alone for the import as a whole.
export type ImportErrors = Record<string, string[]>

export const importRejectedMessage = "These recordings couldn't be imported."

// Thrown when the API refuses an import, carrying its messages for the screen to place.
export class ImportRejectedError extends ApiError {
  readonly errors: ImportErrors

  constructor(errors: ImportErrors) {
    super(400, importRejectedMessage)
    this.name = 'ImportRejectedError'
    this.errors = errors
  }
}

// Imports each chosen recording in the file as a new segment, all of them or, when any is refused, none. The file is
// sent again, since the API keeps nothing between listing and importing. Returns false when there's no project with
// this id.
export async function importRecordings(
  projectId: number,
  file: File,
  choices: RecordingChoice[],
): Promise<boolean> {
  const form = new FormData()
  form.append('file', file)
  choices.forEach((choice, index) => {
    form.append(`recordings[${index}].position`, String(choice.position))
    // A choice with no survey date sends no field for it.
    if (choice.surveyDate !== null) {
      form.append(`recordings[${index}].surveyDate`, choice.surveyDate)
    }
  })
  const response = await apiFetch(
    `${apiBaseUrl}/api/projects/${projectId}/segments/mnemo/import`,
    { method: 'POST', body: form },
  )
  if (response.status === 404) {
    return false
  }
  if (response.status === 400) {
    const problem = (await response.json()) as ValidationProblem
    throw new ImportRejectedError(problem.errors ?? {})
  }
  if (!response.ok) {
    throw new Error('Unable to import the recordings.')
  }
  return true
}
