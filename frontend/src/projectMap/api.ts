import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import { ApiError } from '../api/errors'
import type { ValidationProblem } from '../api/errors'
import type { UnitSystem } from '../projects/api'
import type {
  LineMarker,
  ShotType,
  StationType,
  UnsurveyedLine,
} from '../segments/api'
import type { ItemId } from './itemId'

// A project's project map: every segment of the project, in groups ordered by the lowest segment number in each, and
// every connection of the project. A group is the segments placed relative to each other, and each station's position
// is within its group. Every length is in metres, whatever the project's unit system, but for the readings, which are
// in unitSystem, the project's, and every value is unrounded.
export type ProjectMap = {
  unitSystem: UnitSystem
  groups: ProjectMapGroup[]
  connections: ProjectMapConnection[]
}

// Segments placed relative to each other, in number order: those connected to each other, directly or through other
// segments. A segment with no connection is a group of one. Two connected stations have the same position.
export type ProjectMapGroup = { segments: ProjectMapSegment[] }

// A connection: two stations, in different segments, that are the same point in the cave. It has no direction.
export type ProjectMapConnection = {
  id: number
  stationId: number
  otherStationId: number
}

// A segment as the project map draws and lists it, its stations and shots in order along the line, where shots[i] runs
// from stations[i] to stations[i + 1]. Its survey date is YYYY-MM-DD, or null when it's unknown.
export type ProjectMapSegment = {
  id: number
  number: number
  surveyDate: string | null
  name: string | null
  note: string | null
  stations: ProjectMapStation[]
  shots: ProjectMapShot[]
}

// east and north are where the station lies seen from above, in metres from its group's origin. depth is in metres, and
// depthReading is the same depth in the project's unit system. openWater and stationType are the station's own marks, as
// stored with its segment, and combinedMarks the ones its point is drawn with, which the API combines from every station
// connected to it, so every station at a point has the same ones, and a station with no connection its own.
export type ProjectMapStation = {
  id: number
  depth: number
  depthReading: number
  note: string | null
  openWater: boolean
  stationType: StationType
  combinedMarks: ProjectMapMarks
  east: number
  north: number
}

// The marks of a station, or of a point: whether it is in open water, and its station type.
export type ProjectMapMarks = { openWater: boolean; stationType: StationType }

// distance is in metres, and distanceReading is the same distance in the project's unit system. An unsurveyed line's
// offset distance is in metres, as what the project map is drawn from is. The API gives every line marker and unsurveyed
// line a number for its id, and one the page has added is named another way as it is drawn (see ItemId).
export type ProjectMapShot = {
  id: number
  distance: number
  distanceReading: number
  azimuth: number
  type: ShotType
  note: string | null
  lineMarkers: (Omit<LineMarker, 'id'> & { id: ItemId })[]
  unsurveyedLines: (Omit<UnsurveyedLine, 'id'> & { id: ItemId })[]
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

// A line marker with the shot it is on, as one is saved on its own.
export type ShotLineMarker = LineMarker & { shotId: number }

// Sends a change to something of the project, at a path under it, with its values. A refusal is thrown with the API's own
// message for the screen to show, and any other failure with failedMessage.
async function sendChange(
  projectId: number,
  path: string,
  method: 'POST' | 'PUT',
  body: unknown,
  failedMessage: string,
): Promise<Response> {
  const response = await apiFetch(
    `${apiBaseUrl}/api/projects/${projectId}/${path}`,
    {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  )
  if (response.status === 400) {
    const problem = (await response.json()) as ValidationProblem
    throw new ApiError(
      400,
      Object.values(problem.errors ?? {})
        .flat()
        .join(' ') || failedMessage,
    )
  }
  if (!response.ok) {
    throw new Error(failedMessage)
  }
  return response
}

// Connects two stations of the project. It is refused when it would close a loop (see sendChange).
export async function createConnection(
  projectId: number,
  stationId: number,
  otherStationId: number,
): Promise<ProjectMapConnection> {
  const response = await sendChange(
    projectId,
    'connections',
    'POST',
    { stationId, otherStationId },
    connectFailedMessage,
  )
  return (await response.json()) as ProjectMapConnection
}

export const connectFailedMessage = 'Unable to connect the stations.'

// Sets the marks of the point a station is at: the API writes both to every station there, or to none (see sendChange).
export async function setPointMarks(
  projectId: number,
  stationId: number,
  marks: ProjectMapMarks,
) {
  await sendChange(
    projectId,
    'point-marks',
    'PUT',
    { stationId, ...marks },
    pointMarksFailedMessage,
  )
}

export const pointMarksFailedMessage = "Unable to save the station's marks."

// Removes something of the project, at a path under it. A 404 means it is already gone, which is what the caller
// wanted.
async function sendRemoval(
  projectId: number,
  path: string,
  failedMessage: string,
) {
  const response = await apiFetch(
    `${apiBaseUrl}/api/projects/${projectId}/${path}`,
    { method: 'DELETE' },
  )
  if (!response.ok && response.status !== 404) {
    throw new Error(failedMessage)
  }
}

export async function deleteConnection(
  projectId: number,
  connectionId: number,
) {
  await sendRemoval(
    projectId,
    `connections/${connectionId}`,
    removeConnectionFailedMessage,
  )
}

export const removeConnectionFailedMessage = 'Unable to remove the connection.'

export async function setShotType(
  projectId: number,
  shotId: number,
  type: ShotType,
) {
  await sendChange(
    projectId,
    `shots/${shotId}/type`,
    'PUT',
    { type },
    shotTypeFailedMessage,
  )
}

export const shotTypeFailedMessage = 'Unable to save the shot type.'

// Adds the line marker to its shot, and returns it with the id the API gives it.
export async function createLineMarker(
  projectId: number,
  lineMarker: Omit<ShotLineMarker, 'id'>,
): Promise<LineMarker> {
  const response = await sendChange(
    projectId,
    'line-markers',
    'POST',
    lineMarker,
    lineMarkerFailedMessage,
  )
  return (await response.json()) as LineMarker
}

// Saves every value of the line marker with this id. It moves to the shot it is sent with, which must be one of its own
// segment's.
export async function replaceLineMarker(
  projectId: number,
  { id, ...lineMarker }: ShotLineMarker,
) {
  await sendChange(
    projectId,
    `line-markers/${id}`,
    'PUT',
    lineMarker,
    lineMarkerFailedMessage,
  )
}

export async function deleteLineMarker(projectId: number, id: number) {
  await sendRemoval(projectId, `line-markers/${id}`, lineMarkerFailedMessage)
}

export const lineMarkerFailedMessage = 'Unable to save the line marker.'

// An unsurveyed line with the shot it is off, as one is saved on its own, its offset distance in metres.
export type ShotUnsurveyedLine = UnsurveyedLine & { shotId: number }

// Adds the unsurveyed line off its shot, and returns it with the id the API gives it.
export async function createUnsurveyedLine(
  projectId: number,
  line: Omit<ShotUnsurveyedLine, 'id'>,
): Promise<UnsurveyedLine> {
  const response = await sendChange(
    projectId,
    'unsurveyed-lines',
    'POST',
    line,
    unsurveyedLineFailedMessage,
  )
  return (await response.json()) as UnsurveyedLine
}

// Saves every value of the unsurveyed line with this id. It moves to the shot it is sent with, which must be one of its
// own segment's.
export async function replaceUnsurveyedLine(
  projectId: number,
  { id, ...line }: ShotUnsurveyedLine,
) {
  await sendChange(
    projectId,
    `unsurveyed-lines/${id}`,
    'PUT',
    line,
    unsurveyedLineFailedMessage,
  )
}

export async function deleteUnsurveyedLine(projectId: number, id: number) {
  await sendRemoval(
    projectId,
    `unsurveyed-lines/${id}`,
    unsurveyedLineFailedMessage,
  )
}

export const unsurveyedLineFailedMessage = 'Unable to save the unsurveyed line.'
