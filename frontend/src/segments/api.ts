import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import { ApiError } from '../api/errors'
import type { ValidationProblem } from '../api/errors'
import type { UnitSystem } from '../projects/api'

// A row in a project's list of segments. surveyDate is YYYY-MM-DD, or null when it's unknown. totalLength is in
// unitSystem, the project's, unrounded, and so are the depths and distances in readings, which its thumbnail segment
// map is drawn from.
export type SegmentSummary = {
  id: number
  number: number
  name: string | null
  surveyDate: string | null
  stationCount: number
  totalLength: number
  unitSystem: UnitSystem
  readings: SavedReadings
}

// A saved segment's readings, in order along the line: every one is there. Azimuths are in degrees.
export type SavedReadings = {
  stations: { depth: number; openWater: boolean; stationType: StationType }[]
  shots: { distance: number; azimuth: number; type: ShotType }[]
}

// A segment as the entry screen shows it: a saved one, or a blank new one without ids or readings. Stations and
// shots are in order along the line. Depths and distances are in unitSystem and azimuths in degrees, all unrounded,
// and the survey date is YYYY-MM-DD.
export type Segment = {
  id: number | null
  number: number
  surveyDate: string | null
  name: string | null
  note: string | null
  unitSystem: UnitSystem
  stations: Station[]
  shots: Shot[]
}

// A station is in open water when the surveyor marked it so, and an end of line or a T when the surveyor marked it as
// that type. A new one is none of these, and has no connections.
type Station = {
  id: number | null
  depth: number | null
  note: string | null
  openWater: boolean
  stationType: StationType
  connections: StationConnection[]
}

// The station at the other end of one of a station's connections, in another segment of the project, with what its
// label is made from: its segment's number and its position along that segment, counting from 0. Connections come
// only from the API, and a save doesn't send them.
export type StationConnection = {
  stationId: number
  segmentNumber: number
  position: number
}

// Whether a station is an end of line, a T, or neither. Every station has exactly one.
export type StationType = 'none' | 'endOfLine' | 't'

// A permanent shot was surveyed along line left in the cave, and a jump shot along a temporary line.
export type ShotType = 'permanent' | 'jump'

type Shot = {
  id: number | null
  distance: number | null
  azimuth: number | null
  type: ShotType
  note: string | null
  lineMarkers: LineMarker[]
  unsurveyedLines: UnsurveyedLine[]
}

// Which of its shot's stations an arrow points towards: the one the shot runs from, or the one it runs to.
export type LineMarkerDirection = 'towardsFrom' | 'towardsTo'

export type LineMarkerColor =
  'white' | 'yellow' | 'orange' | 'red' | 'pink' | 'green' | 'blue' | 'black'

// Whether a line marker is an arrow, a cookie or a REM.
export type LineMarkerType = 'arrow' | 'cookie' | 'rem'

// Something fixed to the line along a shot. position is a fraction along the shot, from 0 at the station it runs from
// to 1 at the one it runs to, unrounded. Only an arrow points a way, so direction is null for a cookie or a REM.
export type LineMarker = {
  id: number
  position: number
  type: LineMarkerType
  direction: LineMarkerDirection | null
  color: LineMarkerColor
  note: string | null
}

// Where a line seen off to the side of a shot and not surveyed is, placed relative to a point on the shot with compass
// directions (ADR 0005). position is a fraction along the shot, from 0 at the station it runs from to 1 at the one it
// runs to. Its start is offsetDistance, in the segment's unit system, from that point in the compass direction
// offsetDirection, and it heads in the compass direction direction. Directions are in degrees, and every value is
// unrounded.
export type UnsurveyedLinePlacement = {
  position: number
  offsetDistance: number
  offsetDirection: number
  direction: number
}

export type UnsurveyedLine = UnsurveyedLinePlacement & {
  id: number
  note: string | null
}

// What the user entered. A reading is a number, or null when none was entered, and the survey date is YYYY-MM-DD, or
// null. The API trims the name and notes, validates everything, and converts the depths and distances from unitSystem,
// which is the one the segment was shown in.
export type SegmentRequest = {
  surveyDate: string | null
  name: string
  note: string
  unitSystem: UnitSystem
  stations: {
    id: number | null
    depth: number | null
    note: string
    openWater: boolean
    stationType: StationType
  }[]
  shots: {
    id: number | null
    distance: number | null
    azimuth: number | null
    type: ShotType
    note: string
    lineMarkers: LineMarkerRequest[]
    unsurveyedLines: UnsurveyedLineRequest[]
  }[]
}

// A line marker with an id that was on another shot of the segment moves to the shot it is sent under.
export type LineMarkerRequest = {
  id: number | null
  position: number
  type: LineMarkerType
  direction: LineMarkerDirection | null
  color: LineMarkerColor
  note: string
}

// An unsurveyed line with an id that was off another shot of the segment moves to the shot it is sent under.
// offsetDistance is in the request's unit system.
export type UnsurveyedLineRequest = UnsurveyedLinePlacement & {
  id: number | null
  note: string
}

export const segmentRejectedMessage = "This segment couldn't be saved."

// The API's validation messages, keyed by the camelCase path of the field each belongs to: surveyDate, name, note,
// stations[i].depth, shots[i].azimuth and so on, where i is the row's position in the request. A message keyed by
// stations or shots alone is about the segment as a whole.
export type SegmentErrors = Record<string, string[]>

// Thrown when the API rejects what the user typed, carrying its messages for the screen to place.
export class SegmentRejectedError extends ApiError {
  readonly errors: SegmentErrors

  constructor(errors: SegmentErrors) {
    super(400, segmentRejectedMessage)
    this.name = 'SegmentRejectedError'
    this.errors = errors
  }
}

function segmentsUrl(projectId: number) {
  return `${apiBaseUrl}/api/projects/${projectId}/segments`
}

export async function listSegments(
  projectId: number,
): Promise<SegmentSummary[]> {
  const response = await apiFetch(segmentsUrl(projectId))
  if (!response.ok) {
    throw new Error('Unable to load segments.')
  }
  return (await response.json()) as SegmentSummary[]
}

// The segment to start entering from, with the number it will get. Returns null when there's no project with this
// id.
export async function getNewSegment(
  projectId: number,
): Promise<Segment | null> {
  const response = await apiFetch(`${segmentsUrl(projectId)}/new`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error('Unable to load the new segment.')
  }
  return (await response.json()) as Segment
}

// A saved segment. Returns null when there's no such segment in a project of this user's.
export async function getSegment(
  projectId: number,
  segmentId: number,
): Promise<Segment | null> {
  const response = await apiFetch(`${segmentsUrl(projectId)}/${segmentId}`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error('Unable to load the segment.')
  }
  return (await response.json()) as Segment
}

export function createSegment(
  projectId: number,
  segment: SegmentRequest,
): Promise<Segment> {
  return saveSegment(segmentsUrl(projectId), 'POST', segment)
}

// Replaces the whole saved segment. Rows with an id update that station, shot, line marker or unsurveyed line, rows
// without one are new, and saved rows left out are removed.
export function replaceSegment(
  projectId: number,
  segmentId: number,
  segment: SegmentRequest,
): Promise<Segment> {
  return saveSegment(`${segmentsUrl(projectId)}/${segmentId}`, 'PUT', segment)
}

// A 404 means the segment is already gone, which is what the caller wanted.
export async function deleteSegment(projectId: number, segmentId: number) {
  const response = await apiFetch(`${segmentsUrl(projectId)}/${segmentId}`, {
    method: 'DELETE',
  })
  if (!response.ok && response.status !== 404) {
    throw new Error('Unable to delete segment.')
  }
}

// A 400 means the API rejected something the user typed, so it's thrown with the API's messages for the screen to
// place.
async function saveSegment(
  url: string,
  method: 'POST' | 'PUT',
  segment: SegmentRequest,
): Promise<Segment> {
  const response = await apiFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(segment),
  })

  if (response.status === 400) {
    const problem = (await response.json()) as ValidationProblem
    throw new SegmentRejectedError(problem.errors ?? {})
  }
  // The user is signed out by now. The screen keeps their entries until they sign in again, then shows this.
  if (response.status === 401) {
    throw new ApiError(
      401,
      'You were signed out before the segment could be saved. Save it again.',
    )
  }
  if (!response.ok) {
    throw new Error('Unable to save segment.')
  }
  return (await response.json()) as Segment
}
