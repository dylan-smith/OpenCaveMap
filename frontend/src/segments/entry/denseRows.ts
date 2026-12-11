import { lengthUnit } from '../readings'
import {
  rowField,
  shotLabel,
  shotNumber,
  stationLabel,
  stationNumber,
} from './segmentDraft'
import type { Draft } from './segmentDraft'

// A reading on a line of the dense list, as shown, and the field it was typed in. A blank one is a dash.
export type DenseReading = {
  field: 'depth' | 'distance' | 'azimuth'
  text: string
}

// A line of the dense list in map mode: a station with its depth, or a shot with its distance and azimuth, in the
// order the list shows them from its first reading column. label is the row's full label ("Station 3.2"), and number
// the label without its word ("3.2"), which the list shows beside a mark for its kind.
export type DenseRow = {
  key: string
  kind: 'station' | 'shot'
  label: string
  number: string
  readings: DenseReading[]
  note: string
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

// A reading as typed, with its unit, judging nothing: what isn't a number yet is shown as it is.
function readingText(typed: string, unit: string) {
  const trimmed = typed.trim()
  return trimmed === '' ? blank : `${trimmed}${unit}`
}

// One line for each station and shot, in order along the segment: each station, then the shot leaving it.
export function denseRows(draft: Draft): DenseRow[] {
  const length = ` ${lengthUnit(draft.unitSystem)}`
  return draft.stations.flatMap((station, index) => {
    const stationRow = row({
      key: station.key,
      kind: 'station',
      label: stationLabel(draft, index),
      number: stationNumber(draft, index),
      readings: [{ field: 'depth', text: readingText(station.depth, length) }],
      note: station.note,
    })
    const shot = draft.shots.at(index)
    if (!shot) {
      return [stationRow]
    }
    return [
      stationRow,
      row({
        key: shot.key,
        kind: 'shot',
        label: shotLabel(draft, index),
        number: shotNumber(draft, index),
        readings: [
          { field: 'distance', text: readingText(shot.distance, length) },
          { field: 'azimuth', text: readingText(shot.azimuth, '°') },
        ],
        note: shot.note,
      }),
    ]
  })
}

// A line, which a click lands on at its first reading.
function row(line: Omit<DenseRow, 'landsOn'>): DenseRow {
  return { ...line, landsOn: rowField(line.key, line.readings[0].field) }
}

// What the row with this key says on one line, as the segment map's tooltip shows it: its label and its readings, as
// the dense list words them, such as "Shot 3.2 · 12.4 m · 087°". No row, or a row that has gone, says nothing.
export function rowText(draft: Draft, rowKey: string | null) {
  const found = denseRows(draft).find((dense) => dense.key === rowKey)
  return (
    found &&
    [found.label, ...found.readings.map((reading) => reading.text)].join(' · ')
  )
}

// What a reading's cell shows under the pointer: which reading it is, since the list's headings are hidden and a
// column holds depths and distances both, and the reading in full, in case it was cut to fit. An empty cell has none.
export function readingTitle(reading: DenseReading | undefined) {
  return reading && `${readingNames[reading.field]}: ${reading.text}`
}

// The read-only line above the dense list: its text, the survey date, or that there is none, and the name, then the
// segment note, which the list shows as an icon, or '' when there is none.
export function segmentLine(draft: Draft) {
  const text = [draft.surveyDate || 'No survey date', draft.name]
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' · ')
  return { text, note: draft.note.trim() }
}
