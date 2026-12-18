import { describe, expect, it } from 'vitest'
import { toDraft } from './segmentDraft'
import { markStation, stationMarkItems } from './stationMarks'
import type { StationMark } from './stationMarks'

describe('stationMarkItems', () => {
  it.each([
    [
      'neither mark',
      { openWater: false, endOfLine: false },
      [
        { text: 'Mark as open water', mark: 'openWater', value: true },
        { text: 'Mark as end of line', mark: 'endOfLine', value: true },
      ],
    ],
    [
      'open water',
      { openWater: true, endOfLine: false },
      [
        { text: 'Unmark as open water', mark: 'openWater', value: false },
        { text: 'Mark as end of line', mark: 'endOfLine', value: true },
      ],
    ],
    [
      'end of line',
      { openWater: false, endOfLine: true },
      [
        { text: 'Mark as open water', mark: 'openWater', value: true },
        { text: 'Unmark as end of line', mark: 'endOfLine', value: false },
      ],
    ],
  ])(
    'offers a station with %s an item for each mark, open water first',
    (_, station, expected) => {
      expect(stationMarkItems(station)).toEqual(expected)
    },
  )
})

// Stations 3.0 to 3.2: 3.1 is in open water and 3.2 is an end of line. Row keys come from a counter, so the tables name
// the stations by position.
function draft() {
  return toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: null,
    unitSystem: 'metric',
    stations: [
      { id: 101, depth: 3, note: null, openWater: false, endOfLine: false },
      { id: 102, depth: 12, note: null, openWater: true, endOfLine: false },
      { id: 103, depth: 7, note: null, openWater: false, endOfLine: true },
    ],
    shots: [
      {
        id: 201,
        distance: 30,
        azimuth: 45,
        type: 'permanent',
        note: null,
        unsurveyedLines: [],
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8,
        azimuth: 90,
        type: 'permanent',
        note: null,
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ],
  })
}

// Each station's marks, as [open water, end of line].
function marks(changed: ReturnType<typeof draft>) {
  return changed.stations.map(({ openWater, endOfLine }) => [
    openWater,
    endOfLine,
  ])
}

describe('markStation', () => {
  it.each<[string, number, StationMark, boolean, boolean[][]]>([
    [
      'marks station 3.0 as in open water',
      0,
      'openWater',
      true,
      [
        [true, false],
        [true, false],
        [false, true],
      ],
    ],
    [
      'marks end of line station 3.2 as in open water, keeping its end of line',
      2,
      'openWater',
      true,
      [
        [false, false],
        [true, false],
        [true, true],
      ],
    ],
    [
      'unmarks station 3.1 as in open water',
      1,
      'openWater',
      false,
      [
        [false, false],
        [false, false],
        [false, true],
      ],
    ],
    [
      'marks open water station 3.1 as an end of line, keeping its open water',
      1,
      'endOfLine',
      true,
      [
        [false, false],
        [true, true],
        [false, true],
      ],
    ],
    [
      'unmarks station 3.2 as an end of line',
      2,
      'endOfLine',
      false,
      [
        [false, false],
        [true, false],
        [false, false],
      ],
    ],
  ])('%s, and no other station', (_, index, mark, value, expected) => {
    const opened = draft()

    expect(
      marks(markStation(opened, opened.stations[index].key, mark, value)),
    ).toEqual(expected)
  })

  it.each<[string, number, StationMark, boolean]>([
    ['station 3.1, already in open water', 1, 'openWater', true],
    ['station 3.2, already not in open water', 2, 'openWater', false],
    ['station 3.2, already an end of line', 2, 'endOfLine', true],
    ['station 3.0, already not an end of line', 0, 'endOfLine', false],
  ])('leaves the draft as it was for %s', (_, index, mark, value) => {
    const opened = draft()

    expect(markStation(opened, opened.stations[index].key, mark, value)).toBe(
      opened,
    )
  })
})
