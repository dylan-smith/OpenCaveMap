import { segmentRejectedMessage } from '../api'
import type { SegmentErrors } from '../api'
import { incompleteDateMessage } from '../surveyDate'
import { lineMarkerHeading } from './lineMarkerWording'
import {
  readNumber,
  rowField,
  shotLabel,
  shotRemovedWith,
} from './segmentDraft'
import type { Draft } from './segmentDraft'

// The messages from a rejected save, placed on the screen. fields holds one message per field, keyed by surveyDate,
// name or note, or by a row's key and the field's name, so a message stays with the row it was reported for even if
// rows move. general holds the messages that aren't tied to one field.
export type Messages = {
  fields: Record<string, string>
  general: string[]
}

// The fields a message can be placed on.
const segmentFields = ['surveyDate', 'name', 'note']
const stationFields = ['depth', 'note']
const shotFields = ['distance', 'azimuth', 'note']

// The API keys each message by the field's path in the request, such as stations[1].depth, so the row is found by
// its position in the draft that was sent. Returns null for a path with no field on the screen.
function fieldForPath(sent: Draft, path: string) {
  if (segmentFields.includes(path)) {
    return path
  }
  const match = /^(stations|shots)\[(\d+)\]\.(\w+)$/.exec(path)
  if (match === null) {
    return null
  }
  const [, rows, index, field] = match
  const row =
    rows === 'stations'
      ? sent.stations.at(Number(index))
      : sent.shots.at(Number(index))
  const fields = rows === 'stations' ? stationFields : shotFields
  return row && fields.includes(field) ? rowField(row.key, field) : null
}

// What a message about a shot's line markers belongs to, as a general message names it, since they have no field on
// the screen: the shot, as in "Shot 3.2", for a path such as shots[1].lineMarkers, and its line marker, as in "Cookie
// on Shot 3.2", for one of a line marker's fields, such as shots[1].lineMarkers[0].note. A line marker the shot that
// was sent hasn't got is named by its shot. Null for any other path, or a shot the draft that was sent hasn't got.
function lineMarkerOwner(sent: Draft, path: string) {
  const match = /^shots\[(\d+)\]\.lineMarkers(?:\[(\d+)\]\.\w+)?$/.exec(path)
  if (match === null || Number(match[1]) >= sent.shots.length) {
    return null
  }
  const shot = Number(match[1])
  const lineMarker =
    match[2] === undefined
      ? undefined
      : sent.shots[shot].lineMarkers.at(Number(match[2]))
  return lineMarker === undefined
    ? shotLabel(sent, shot)
    : lineMarkerHeading(sent, shot, lineMarker.type)
}

export function placeMessages(sent: Draft, errors: SegmentErrors): Messages {
  const fields: Record<string, string> = {}
  const general: string[] = []
  for (const [path, messages] of Object.entries(errors)) {
    const field = fieldForPath(sent, path)
    if (field === null) {
      const owner = lineMarkerOwner(sent, path)
      general.push(
        ...messages.map((message) =>
          owner === null ? message : `${owner}: ${message}`,
        ),
      )
    } else {
      fields[field] = messages.join(' ')
    }
  }
  return { fields, general }
}

// A field's message goes once the user changes that field. The summary goes with the last message. Returns the same
// messages when none of the fields had one, so nothing re-renders.
export function clearMessages(
  messages: Messages | null,
  fields: string[],
): Messages | null {
  if (messages === null || !fields.some((field) => field in messages.fields)) {
    return messages
  }
  const remaining = Object.fromEntries(
    Object.entries(messages.fields).filter(
      ([field]) => !fields.includes(field),
    ),
  )
  return Object.keys(remaining).length === 0 && messages.general.length === 0
    ? null
    : { ...messages, fields: remaining }
}

// The fields whose messages go when fields of the station with stationKey change. A depth also takes the distances of
// the shots on either side, whose message may be that the shot is shorter than the depth change between its stations.
export function fieldsChangedAtStation(
  draft: Draft,
  stationKey: string,
  fields: string[],
) {
  const index = draft.stations.findIndex((row) => row.key === stationKey)
  // shots[i] runs from stations[i] to stations[i + 1].
  const shots = fields.includes('depth')
    ? draft.shots.slice(Math.max(index - 1, 0), index + 1)
    : []
  return [
    ...fields.map((field) => rowField(stationKey, field)),
    ...shots.map((shot) => rowField(shot.key, 'distance')),
  ]
}

// The fields of the station at index and of the shot removed with it (see removeStationAt), whose messages go with
// them.
export function fieldsRemovedWith(draft: Draft, index: number) {
  const station = draft.stations[index]
  const shot = shotRemovedWith(draft, index)
  return [
    ...stationFields.map((field) => rowField(station.key, field)),
    ...(shot ? shotFields.map((field) => rowField(shot.key, field)) : []),
  ]
}

// The API takes a reading as a number and a date as a whole date, so what isn't one can't be sent, and the screen says
// so itself. A date field holds no value until its day, month and year are all typed, so surveyDateIncomplete, which
// the field itself reports, tells a partly typed date from one left blank: a blank one is sent as no survey date. This
// is the only thing about these entries the screen checks: whether a reading is missing or out of range is the API's
// to say. Returns null when every entry can be sent.
export function unreadableEntries(
  draft: Draft,
  surveyDateIncomplete: boolean,
): Messages | null {
  const fields: Record<string, string> = {}
  if (surveyDateIncomplete) {
    fields.surveyDate = incompleteDateMessage
  }
  function check(rowKey: string, field: string, name: string, text: string) {
    if (Number.isNaN(readNumber(text))) {
      fields[rowField(rowKey, field)] =
        `${name} must be a number, such as 12.5.`
    }
  }
  for (const station of draft.stations) {
    check(station.key, 'depth', 'Depth', station.depth)
  }
  for (const shot of draft.shots) {
    check(shot.key, 'distance', 'Distance', shot.distance)
    check(shot.key, 'azimuth', 'Azimuth', shot.azimuth)
  }
  return Object.keys(fields).length === 0 ? null : { fields, general: [] }
}

function fieldsToFix(count: number) {
  return count === 1 ? '1 field needs fixing.' : `${count} fields need fixing.`
}

// The line that heads the messages from a rejected save: that it wasn't saved, and how many fields have a message.
export function rejectionSummary(messages: Messages) {
  const count = Object.keys(messages.fields).length
  return count === 0
    ? segmentRejectedMessage
    : `${segmentRejectedMessage} ${fieldsToFix(count)}`
}

export function shotsToCheck(count: number) {
  return count === 1
    ? '1 shot needs checking.'
    : `${count} shots need checking.`
}
