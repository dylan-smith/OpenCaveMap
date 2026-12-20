import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import type {
  LineMarker,
  ShotType,
  StationType,
  UnsurveyedLinePlacement,
} from '../segments/api'

// A project's project map: every segment of the project, in groups ordered by the lowest segment number in each. A
// group is the segments placed relative to each other, and each station's position is within its group. Every length
// is in metres, whatever the project's unit system, and every value is unrounded.
export type ProjectMap = { groups: ProjectMapGroup[] }

// Segments placed relative to each other, in number order. A segment with nothing to place it by is a group of one.
export type ProjectMapGroup = { segments: ProjectMapSegment[] }

// A segment as the project map draws it, its stations and shots in order along the line, where shots[i] runs from
// stations[i] to stations[i + 1].
export type ProjectMapSegment = {
  id: number
  number: number
  name: string | null
  stations: ProjectMapStation[]
  shots: ProjectMapShot[]
}

// east and north are where the station lies seen from above, in metres from its group's origin.
export type ProjectMapStation = {
  id: number
  depth: number
  openWater: boolean
  stationType: StationType
  east: number
  north: number
}

// An unsurveyed line's offset distance is in metres, as every length on the project map is.
export type ProjectMapShot = {
  id: number
  distance: number
  azimuth: number
  type: ShotType
  lineMarkers: LineMarker[]
  unsurveyedLines: (UnsurveyedLinePlacement & { id: number })[]
}

// The project's project map. Returns null when there's no project with this id among the user's.
export async function getProjectMap(
  projectId: number,
): Promise<ProjectMap | null> {
  const response = await apiFetch(`${apiBaseUrl}/api/projects/${projectId}/map`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error('Unable to load the project map.')
  }
  return (await response.json()) as ProjectMap
}
