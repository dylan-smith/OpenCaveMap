import type { UnitSystem } from '../../projects/api'
import type {
  Segment,
  SegmentRequest,
  ShotType,
  StationConnection,
  StationType,
} from '../api'
import type { SegmentReadings } from '../map/stationPositions'
import { lengthText, roundLength } from '../readings'
import { stationLabelAt, stationNumberAt } from '../stationLabel'
import { lineMarkersToSend, toDraftLineMarkers } from './lineMarkerDraft'
import type { DraftLineMarker } from './lineMarkerDraft'
import { localDate } from './localDate'
import {
  toDraftUnsurveyedLines,
  unsurveyedLinesToSend,
} from './unsurveyedLineDraft'
import type { DraftUnsurveyedLine } from './unsurveyedLineDraft'

// What the user has typed. Readings are kept as text, and read as numbers when the segment is saved. key identifies a
// row to React, since rows added here have no id until they're saved. shots[i] runs from stations[i] to
// stations[i + 1]. A saved row also keeps the depth or distance the API sent, which is shown rounded (see
// lengthToSend), and a row added here has null. A station's connections are as the API sent them, and never sent back.
export type DraftStation = {
  key: string
  id: number | null
  depth: string
  savedDepth: number | null
  note: string
  openWater: boolean
  stationType: StationType
  connections: StationConnection[]
}

export type DraftShot = {
  key: string
  id: number | null
  distance: string
  savedDistance: number | null
  azimuth: string
  type: ShotType
  note: string
  // Set when inserting or removing a station makes this shot join different stations, so its distance and azimuth
  // need checking. It belongs to this editing session and is never saved.
  review: boolean
  // Held on the shot's row, so they stay with it as stations are inserted and removed, and go when it does.
  lineMarkers: DraftLineMarker[]
  unsurveyedLines: DraftUnsurveyedLine[]
}

// unitSystem is the one the API sent the readings in. It goes back with them unchanged, so the API converts what was
// typed from the units the screen showed, even if the project's setting has changed since.
export type Draft = {
  number: number
  unitSystem: UnitSystem
  surveyDate: string
  name: string
  note: string
  stations: DraftStation[]
  shots: DraftShot[]
}

let lastRowKey = 0

function nextRowKey() {
  lastRowKey += 1
  return `row-${lastRowKey}`
}

// A new station isn't in open water, and is neither an end of line nor a T, wherever it's added, until the surveyor
// marks it. It has no connections until it is saved.
export function newStation(): DraftStation {
  return {
    key: nextRowKey(),
    id: null,
    depth: '',
    savedDepth: null,
    note: '',
    openWater: false,
    stationType: 'none',
    connections: [],
  }
}

// A new shot is a permanent shot, wherever it's added, until the surveyor marks it as another type.
export function newShot(): DraftShot {
  return {
    key: nextRowKey(),
    id: null,
    distance: '',
    savedDistance: null,
    azimuth: '',
    type: 'permanent',
    note: '',
    review: false,
    lineMarkers: [],
    unsurveyedLines: [],
  }
}

// A reading is a plain decimal number. Spaces around it and zeros in front of it (045) are fine, and the decimal
// separator is a dot. Thousands separators, exponents and plus signs aren't numbers here. A minus sign is, so that the
// API can say what range the reading must be in.
const plainDecimal = /^-?(\d+(\.\d*)?|\.\d+)$/

// No reading is this long, and any number that fits is one the API can read.
export const readingMaxLength = 20

// The longest notes the API takes, for a segment and for a station or shot. Its validator checks them, so its contract
// has no number to hold these to: keep them the same as SegmentNoteMaxLength and RowNoteMaxLength in SegmentValidator.
export const segmentNoteMaxLength = 2000
export const rowNoteMaxLength = 500

// The number a reading's text stands for: null when nothing is typed, and NaN when what's typed isn't a number.
export function readNumber(text: string) {
  const trimmed = text.trim()
  if (trimmed === '') {
    return null
  }
  return plainDecimal.test(trimmed) ? Number(trimmed) : Number.NaN
}

// An azimuth is shown as it comes, and a depth or distance rounded.
function readingText(reading: number | null) {
  return reading === null ? '' : String(reading)
}

function lengthReadingText(length: number | null, unitSystem: UnitSystem) {
  return length === null ? '' : lengthText(length, unitSystem)
}

// A depth or distance is shown rounded, so while it still reads as the number shown, the unrounded one the API sent
// goes back instead. Saving without changing a reading then leaves it exactly as stored.
function lengthToSend(
  text: string,
  saved: number | null,
  unitSystem: UnitSystem,
) {
  const typed = readNumber(text)
  return saved !== null && typed === roundLength(saved, unitSystem)
    ? saved
    : typed
}

// A new segment, which has no id yet, starts on today's date, YYYY-MM-DD on the device's calendar. A saved one shows
// its own date, or none.
export function toDraft(
  segment: Segment,
  today = localDate(new Date()),
): Draft {
  return {
    number: segment.number,
    unitSystem: segment.unitSystem,
    surveyDate: segment.id === null ? today : (segment.surveyDate ?? ''),
    name: segment.name ?? '',
    note: segment.note ?? '',
    stations: segment.stations.map((station) => ({
      key: nextRowKey(),
      id: station.id,
      depth: lengthReadingText(station.depth, segment.unitSystem),
      savedDepth: station.depth,
      note: station.note ?? '',
      openWater: station.openWater,
      stationType: station.stationType,
      connections: station.connections,
    })),
    shots: segment.shots.map((shot) => ({
      key: nextRowKey(),
      id: shot.id,
      distance: lengthReadingText(shot.distance, segment.unitSystem),
      savedDistance: shot.distance,
      azimuth: readingText(shot.azimuth),
      type: shot.type,
      note: shot.note ?? '',
      review: false,
      lineMarkers: toDraftLineMarkers(shot.lineMarkers),
      unsurveyedLines: toDraftUnsurveyedLines(shot.unsurveyedLines),
    })),
  }
}

// Stations and shots are inserted and removed in pairs so the segment has no gap: a station with the shot arriving at
// it, or for the first station, the shot leaving it. The one shot that then joins different stations is flagged.
export function insertStationAfter(
  draft: Draft,
  index: number,
  station: DraftStation,
  shot: DraftShot,
): Draft {
  return {
    ...draft,
    stations: draft.stations.toSpliced(index + 1, 0, station),
    // The shot that used to leave this station now leaves the new one.
    shots: flagShot(draft.shots, index).toSpliced(index, 0, shot),
  }
}

export function removeStationAt(draft: Draft, index: number): Draft {
  const stations = draft.stations.toSpliced(index, 1)
  if (index === 0) {
    return { ...draft, stations, shots: draft.shots.toSpliced(0, 1) }
  }
  // The shot that left the removed station now leaves the one before it.
  return {
    ...draft,
    stations,
    shots: flagShot(draft.shots, index).toSpliced(index - 1, 1),
  }
}

// Flags the shot at index for review, if there is one.
function flagShot(shots: DraftShot[], index: number) {
  return shots.map((shot, i) =>
    i === index ? { ...shot, review: true } : shot,
  )
}

// The shot removed along with the station at index.
export function shotRemovedWith(draft: Draft, index: number) {
  return draft.shots.at(index === 0 ? 0 : index - 1)
}

// The button that asked to remove the station at index goes with it, so focus moves to the depth of the station
// before it, or of the new first station.
export function focusAfterRemoving(draft: Draft, index: number) {
  const station = draft.stations[index === 0 ? 1 : index - 1]
  return rowField(station.key, 'depth')
}

// Adds a shot and station at the end.
export function appendShotAndStation(
  draft: Draft,
  station: DraftStation,
  shot: DraftShot,
): Draft {
  return {
    ...draft,
    stations: [...draft.stations, station],
    shots: [...draft.shots, shot],
  }
}

export function changeStation(
  draft: Draft,
  key: string,
  changes: Partial<DraftStation>,
): Draft {
  return {
    ...draft,
    stations: draft.stations.map((station) =>
      station.key === key ? { ...station, ...changes } : station,
    ),
  }
}

// Editing a flagged shot's distance or azimuth deals with the flag, as confirming it does.
export function changeShot(
  draft: Draft,
  key: string,
  changes: Partial<DraftShot>,
): Draft {
  const reviewed =
    'distance' in changes || 'azimuth' in changes ? { review: false } : {}
  return {
    ...draft,
    shots: draft.shots.map((shot) =>
      shot.key === key ? { ...shot, ...changes, ...reviewed } : shot,
    ),
  }
}

// Sets a shot's type, as the shot type item of a shot's menu does in either mode (see shotTypeToggle). The type the
// shot has already leaves the draft as it was, the same object, so setting it is no change.
export function changeShotType(
  draft: Draft,
  key: string,
  type: ShotType,
): Draft {
  return draft.shots.some((shot) => shot.key === key && shot.type !== type)
    ? changeShot(draft, key, { type })
    : draft
}

// A reading that isn't a number (see unreadableEntries) is written to JSON as null, like one that's missing, and a
// blank survey date as null, for no survey date.
export function toRequest(draft: Draft): SegmentRequest {
  return {
    surveyDate: draft.surveyDate === '' ? null : draft.surveyDate,
    name: draft.name,
    note: draft.note,
    unitSystem: draft.unitSystem,
    stations: draft.stations.map(
      ({ id, depth, savedDepth, note, openWater, stationType }) => ({
        id,
        depth: lengthToSend(depth, savedDepth, draft.unitSystem),
        note,
        openWater,
        stationType,
      }),
    ),
    shots: draft.shots.map(
      ({
        id,
        distance,
        savedDistance,
        azimuth,
        type,
        note,
        lineMarkers,
        unsurveyedLines,
      }) => ({
        id,
        distance: lengthToSend(distance, savedDistance, draft.unitSystem),
        azimuth: readNumber(azimuth),
        type,
        note,
        lineMarkers: lineMarkersToSend(lineMarkers),
        unsurveyedLines: unsurveyedLinesToSend(unsurveyedLines),
      }),
    ),
  }
}

// The readings the segment map is drawn from: those a save would send, with NaN for one that isn't a number.
export function draftReadings(draft: Draft): SegmentReadings {
  const { stations, shots } = toRequest(draft)
  return {
    stations: stations.map(({ depth, openWater, stationType }) => ({
      depth,
      openWater,
      stationType,
    })),
    shots: shots.map(({ distance, azimuth, type }) => ({
      distance,
      azimuth,
      type,
    })),
  }
}

// What a save would send, so two drafts with the same entries match even if their rows' keys or review flags differ.
// Comparing with this tells whether anything has changed since the screen opened.
export function comparisonText(draft: Draft) {
  return JSON.stringify(toRequest(draft))
}

// A row's field, keyed like its message (see Messages) and its input.
export function rowField(rowKey: string, field: string) {
  return `${rowKey}.${field}`
}

// A label is the word Station or Shot and the row's number: the segment's number and the row's position, joined by a
// dot. Stations count from 0 and shots from 1.
type Numbered = Pick<Draft, 'number'>

export function stationNumber(segment: Numbered, index: number) {
  return stationNumberAt(segment.number, index)
}

export function shotNumber(segment: Numbered, index: number) {
  return `${segment.number}.${index + 1}`
}

export function stationLabel(segment: Numbered, index: number) {
  return stationLabelAt(segment.number, index)
}

export function shotLabel(segment: Numbered, index: number) {
  return `Shot ${shotNumber(segment, index)}`
}

// The readings in the order they're written on a slate: each station's depth, then the distance and azimuth of the
// shot leaving it. Enter moves along this order. Tab follows it too, because the notes are out of the Tab order.
export function readingOrder(draft: Draft) {
  return draft.stations.flatMap((station, index) => {
    const shot = draft.shots.at(index)
    return shot
      ? [
          rowField(station.key, 'depth'),
          rowField(shot.key, 'distance'),
          rowField(shot.key, 'azimuth'),
        ]
      : [rowField(station.key, 'depth')]
  })
}
