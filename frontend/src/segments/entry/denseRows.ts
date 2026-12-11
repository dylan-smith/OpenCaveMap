import { lengthUnit } from '../readings'
import {
  rowField,
  shotLabel,
  shotNumber,
  stationLabel,
  stationNumber,
} from './segmentDraft'
import type { Draft } from './segmentDraft'

// A line of the dense list in map mode: a station with its depth, or a shot with its distance and azimuth. A reading
// the row doesn't have is null, and a blank one a dash. label is the row's full label ("Station 3.2"), and number the
// label without its word ("3.2"), which the list shows beside a mark for its kind.
export type DenseRow = {
  key: string
  kind: 'station' | 'shot'
  label: string
  number: string
  depth: string | null
  distance: string | null
  azimuth: string | null
  note: string
  // The form's field a click on the row lands on (see rowField): a station's depth, or a shot's distance.
  landsOn: string
}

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
    const stationRow: DenseRow = {
      key: station.key,
      kind: 'station',
      label: stationLabel(draft, index),
      number: stationNumber(draft, index),
      depth: readingText(station.depth, length),
      distance: null,
      azimuth: null,
      note: station.note,
      landsOn: rowField(station.key, 'depth'),
    }
    const shot = draft.shots.at(index)
    if (!shot) {
      return [stationRow]
    }
    return [
      stationRow,
      {
        key: shot.key,
        kind: 'shot',
        label: shotLabel(draft, index),
        number: shotNumber(draft, index),
        depth: null,
        distance: readingText(shot.distance, length),
        azimuth: readingText(shot.azimuth, '°'),
        note: shot.note,
        landsOn: rowField(shot.key, 'distance'),
      },
    ]
  })
}

// What a reading's cell shows under the pointer: which reading it is, since the list's headings are hidden, and the
// reading in full, in case it was cut to fit. A row without the reading has no title.
export function readingTitle(
  reading: 'Depth' | 'Distance' | 'Azimuth',
  text: string | null,
) {
  return text === null ? undefined : `${reading}: ${text}`
}

// The read-only line above the dense list: the survey date, or that there is none, the name and the segment note.
export function segmentLine(draft: Draft) {
  return [draft.surveyDate || 'No survey date', draft.name, draft.note]
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' · ')
}
