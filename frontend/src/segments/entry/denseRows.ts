import type { ShotType, StationType } from '../api'
import { lengthUnit } from '../readings'
import { stationTypes } from '../stationTypes'
import {
  rowField,
  shotLabel,
  shotNumber,
  stationLabel,
  stationNumber,
} from './segmentDraft'
import type { Draft, DraftShot, DraftStation } from './segmentDraft'
import { oneLine } from './oneLine'

// What the dense list needs of the segment it lists, and what ties its rows to a map beside it needs (see rowFocus),
// which a draft has, and a saved segment shown read-only can be given (see listedSegment in projectMap/). Its readings
// are text, in unitSystem, as an unsurveyed line's offset distance is, and its survey date, name and notes are '' when
// there are none.
export type ListedSegment = Pick<
  Draft,
  'number' | 'unitSystem' | 'surveyDate' | 'name' | 'note'
> & {
  stations: Pick<
    DraftStation,
    'key' | 'depth' | 'note' | 'openWater' | 'stationType'
  >[]
  shots: Pick<
    DraftShot,
    | 'key'
    | 'distance'
    | 'azimuth'
    | 'type'
    | 'note'
    | 'lineMarkers'
    | 'unsurveyedLines'
  >[]
}

// A reading on a line of the dense list, as shown, and the field it was typed in. A blank one is a dash.
export type DenseReading = {
  field: 'depth' | 'distance' | 'azimuth'
  text: string
}

// A line of the dense list in map mode: a station with its depth, or a shot with its distance and azimuth, in the
// order the list shows them from its first reading column. label is the row's full label ("Station 3.2"), and number
// the label without its word ("3.2"), which the list shows beside a mark for its kind. marks are what the screen says
// of the row's state (see rowMarks). info is what the row's info icon shows (see infoText), and '' for a row with no
// icon.
export type DenseRow = {
  key: string
  kind: 'station' | 'shot'
  label: string
  number: string
  marks: string[]
  readings: DenseReading[]
  info: string
  // The form's field a click anywhere on the row lands on (see rowField): its first reading's, which is a station's
  // depth or a shot's distance.
  landsOn: string
}

const readingNames = {
  depth: 'Depth',
  distance: 'Distance',
  azimuth: 'Azimuth',
} as const

const blank = '–'

// What the screen says of a row's state wherever it describes the row in words, in the glossary's terms: "Jump shot" for
// a jump shot, "Open water" for a station in open water and its station type's row mark (see stationTypes), open water
// first when a station has both, and nothing for a permanent shot or any other station.
export function rowMarks(
  row: { type: ShotType } | { openWater: boolean; stationType: StationType },
): string[] {
  if ('type' in row) {
    return row.type === 'jump' ? ['Jump shot'] : []
  }
  const typeMark = stationTypes[row.stationType].rowMark
  return [
    ...(row.openWater ? ['Open water'] : []),
    ...(typeMark === null ? [] : [typeMark]),
  ]
}

// What a row's info icon shows: its marks (see rowMarks), then the row's note on the lines beneath. A row with neither
// shows no icon, which this says with ''.
export function infoText(marks: string[], note: string) {
  return [...marks, note].filter((part) => part !== '').join('\n')
}

// A reading as typed, with its unit, judging nothing: what isn't a number yet is shown as it is.
function readingText(typed: string, unit: string) {
  const trimmed = typed.trim()
  return trimmed === '' ? blank : `${trimmed}${unit}`
}

// One line for each station and shot, in order along the segment: each station, then the shot leaving it.
export function denseRows(segment: ListedSegment): DenseRow[] {
  const length = ` ${lengthUnit(segment.unitSystem)}`
  return segment.stations.flatMap((station, index) => {
    const stationRow = row({
      key: station.key,
      kind: 'station',
      label: stationLabel(segment, index),
      number: stationNumber(segment, index),
      marks: rowMarks(station),
      readings: [{ field: 'depth', text: readingText(station.depth, length) }],
      note: station.note,
    })
    const shot = segment.shots.at(index)
    if (!shot) {
      return [stationRow]
    }
    return [
      stationRow,
      row({
        key: shot.key,
        kind: 'shot',
        label: shotLabel(segment, index),
        number: shotNumber(segment, index),
        marks: rowMarks(shot),
        readings: [
          { field: 'distance', text: readingText(shot.distance, length) },
          { field: 'azimuth', text: readingText(shot.azimuth, '°') },
        ],
        note: shot.note,
      }),
    ]
  })
}

// A line, which a click lands on at its first reading, and whose info icon shows its marks and note.
function row({
  note,
  ...line
}: Omit<DenseRow, 'info' | 'landsOn'> & { note: string }): DenseRow {
  return {
    ...line,
    info: infoText(line.marks, note),
    landsOn: rowField(line.key, line.readings[0].field),
  }
}

// What the row with this key says on one line, as the segment map's tooltip shows it: its label, its marks, and its
// readings, as the dense list words them, such as "Shot 3.2 · Jump shot · 12.4 m · 087°" or "Station 3.4 · Open water ·
// End of line · 0.0 m". No row, or a row that has gone, says nothing.
export function rowText(segment: ListedSegment, rowKey: string | null) {
  const found = denseRows(segment).find((dense) => dense.key === rowKey)
  return (
    found &&
    [
      found.label,
      ...found.marks,
      ...found.readings.map((reading) => reading.text),
    ].join(' · ')
  )
}

// What a reading's cell shows under the pointer: which reading it is, since the list's headings are hidden and a
// column holds depths and distances both, and the reading in full, in case it was cut to fit. An empty cell has none.
export function readingTitle(reading: DenseReading | undefined) {
  return reading && `${readingNames[reading.field]}: ${reading.text}`
}

// The read-only line above the dense list: its text, the survey date, or that there is none, and the name, then the
// segment note, which the list shows as an icon, or '' when there is none.
export function segmentLine(segment: ListedSegment) {
  const text = oneLine([segment.surveyDate || 'No survey date', segment.name])
  return { text, note: segment.note.trim() }
}
