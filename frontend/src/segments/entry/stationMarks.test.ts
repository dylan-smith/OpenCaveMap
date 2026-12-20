import { describe, expect, it } from 'vitest'
import type { StationType } from '../api'
import { toDraft } from './segmentDraft'
import { markStation, stationMarkItems } from './stationMarks'
import type { StationMarks } from './stationMarks'

// A station's marks after choosing an item: the item's change applied to them.
const chosen = (
  station: StationMarks,
  item: { change: Partial<StationMarks> },
) => ({ ...station, ...item.change }) satisfies StationMarks

describe('stationMarkItems', () => {
  // For each station, its menu's items as [wording, the marks choosing it leaves], in order.
  it.each<[string, StationMarks, [string, StationMarks][]]>([
    [
      'neither mark',
      { openWater: false, stationType: 'none' },
      [
        ['Mark as open water', { openWater: true, stationType: 'none' }],
        ['Mark as end of line', { openWater: false, stationType: 'endOfLine' }],
        ['Mark as T', { openWater: false, stationType: 't' }],
      ],
    ],
    [
      'open water',
      { openWater: true, stationType: 'none' },
      [
        ['Unmark as open water', { openWater: false, stationType: 'none' }],
        ['Mark as end of line', { openWater: true, stationType: 'endOfLine' }],
        ['Mark as T', { openWater: true, stationType: 't' }],
      ],
    ],
    [
      'end of line',
      { openWater: false, stationType: 'endOfLine' },
      [
        ['Mark as open water', { openWater: true, stationType: 'endOfLine' }],
        ['Unmark as end of line', { openWater: false, stationType: 'none' }],
        ['Mark as T', { openWater: false, stationType: 't' }],
      ],
    ],
    [
      'open water and end of line',
      { openWater: true, stationType: 'endOfLine' },
      [
        [
          'Unmark as open water',
          { openWater: false, stationType: 'endOfLine' },
        ],
        ['Unmark as end of line', { openWater: true, stationType: 'none' }],
        ['Mark as T', { openWater: true, stationType: 't' }],
      ],
    ],
    [
      'the type T',
      { openWater: false, stationType: 't' },
      [
        ['Mark as open water', { openWater: true, stationType: 't' }],
        ['Mark as end of line', { openWater: false, stationType: 'endOfLine' }],
        ['Unmark as T', { openWater: false, stationType: 'none' }],
      ],
    ],
    [
      'open water and the type T',
      { openWater: true, stationType: 't' },
      [
        ['Unmark as open water', { openWater: false, stationType: 't' }],
        ['Mark as end of line', { openWater: true, stationType: 'endOfLine' }],
        ['Unmark as T', { openWater: true, stationType: 'none' }],
      ],
    ],
  ])(
    'offers a station with %s an item for each mark, open water, end of line and T, each making its change',
    (_, station, expected) => {
      expect(
        stationMarkItems(station).map((item) => [
          item.text,
          chosen(station, item),
        ]),
      ).toEqual(expected)
    },
  )
})

// Stations 3.0 to 3.3: 3.1 is in open water, 3.2 is an end of line and 3.3 is a T. Row keys come from a counter, so
// the tables name the stations by position.
function draft() {
  return toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: null,
    unitSystem: 'metric',
    stations: [
      {
        id: 101,
        depth: 3,
        note: null,
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 102,
        depth: 12,
        note: null,
        openWater: true,
        stationType: 'none',
        connections: [],
      },
      {
        id: 103,
        depth: 7,
        note: null,
        openWater: false,
        stationType: 'endOfLine',
        connections: [],
      },
      {
        id: 104,
        depth: 9,
        note: null,
        openWater: false,
        stationType: 't',
        connections: [],
      },
    ],
    shots: [201, 202, 203].map((id) => ({
      id,
      distance: 8,
      azimuth: 90,
      type: 'permanent' as const,
      note: null,
      unsurveyedLines: [],
      lineMarkers: [],
    })),
  })
}

// Each station's marks, as [open water, station type].
function marks(changed: ReturnType<typeof draft>) {
  return changed.stations.map(({ openWater, stationType }) => [
    openWater,
    stationType,
  ])
}

describe('markStation', () => {
  it.each<[string, number, Partial<StationMarks>, [boolean, StationType][]]>([
    [
      'marks station 3.0 as in open water',
      0,
      { openWater: true },
      [
        [true, 'none'],
        [true, 'none'],
        [false, 'endOfLine'],
        [false, 't'],
      ],
    ],
    [
      'marks end of line station 3.2 as in open water, keeping its end of line',
      2,
      { openWater: true },
      [
        [false, 'none'],
        [true, 'none'],
        [true, 'endOfLine'],
        [false, 't'],
      ],
    ],
    [
      'unmarks station 3.1 as in open water',
      1,
      { openWater: false },
      [
        [false, 'none'],
        [false, 'none'],
        [false, 'endOfLine'],
        [false, 't'],
      ],
    ],
    [
      'marks open water station 3.1 as an end of line, keeping its open water',
      1,
      { stationType: 'endOfLine' },
      [
        [false, 'none'],
        [true, 'endOfLine'],
        [false, 'endOfLine'],
        [false, 't'],
      ],
    ],
    [
      'marks T station 3.3 as an end of line, in place of the T',
      3,
      { stationType: 'endOfLine' },
      [
        [false, 'none'],
        [true, 'none'],
        [false, 'endOfLine'],
        [false, 'endOfLine'],
      ],
    ],
    [
      'marks end of line station 3.2 as a T, in place of the end of line',
      2,
      { stationType: 't' },
      [
        [false, 'none'],
        [true, 'none'],
        [false, 't'],
        [false, 't'],
      ],
    ],
    [
      'unmarks station 3.2 as an end of line',
      2,
      { stationType: 'none' },
      [
        [false, 'none'],
        [true, 'none'],
        [false, 'none'],
        [false, 't'],
      ],
    ],
  ])('%s, and no other station', (_, index, change, expected) => {
    const opened = draft()

    expect(
      marks(markStation(opened, opened.stations[index].key, change)),
    ).toEqual(expected)
  })

  it.each<[string, number, Partial<StationMarks>]>([
    ['station 3.1, already in open water', 1, { openWater: true }],
    ['station 3.2, already not in open water', 2, { openWater: false }],
    ['station 3.2, already an end of line', 2, { stationType: 'endOfLine' }],
    ['station 3.3, already a T', 3, { stationType: 't' }],
    ['station 3.0, already neither type', 0, { stationType: 'none' }],
  ])('leaves the draft as it was for %s', (_, index, change) => {
    const opened = draft()

    expect(markStation(opened, opened.stations[index].key, change)).toBe(opened)
  })
})
