import { apiFetch } from '../../api/client'
import { ApiError } from '../../api/errors'
import { apiBaseUrl } from '../../config'
import type { UnitSystem } from '../../projects/api'

// A recording in a Mnemo file, as the API lists it. position is its place in the file's list, from 0. date is
// YYYY-MM-DD, or null when the device's clock was unset. totalLength and maxDepth are in unitSystem, the project's,
// unrounded.
export type RecordingSummary = {
  position: number
  name: string
  date: string | null
  shotCount: number
  totalLength: number
  maxDepth: number
  unitSystem: UnitSystem
}

type ValidationProblem = {
  errors?: Record<string, string[] | undefined>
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
