import { describe, expect, it } from 'vitest'
import { toDraft } from './segmentDraft'
import { markEndOfLine, markOpenWater } from './stationMarks'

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
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8,
        azimuth: 90,
        type: 'permanent',
        note: null,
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

describe('markOpenWater', () => {
  it.each([
    [
      'marks station 3.0',
      0,
      true,
      [
        [true, false],
        [true, false],
        [false, true],
      ],
    ],
    [
      'marks station 3.2, which stays an end of line',
      2,
      true,
      [
        [false, false],
        [true, false],
        [true, true],
      ],
    ],
    [
      'unmarks station 3.1',
      1,
      false,
      [
        [false, false],
        [false, false],
        [false, true],
      ],
    ],
  ])('%s, and no other station', (_, index, openWater, expected) => {
    const opened = draft()

    expect(
      marks(markOpenWater(opened, opened.stations[index].key, openWater)),
    ).toEqual(expected)
  })

  it.each([
    ['station 3.1, already in open water', 1, true],
    ['station 3.2, already not in open water', 2, false],
  ])('leaves the draft as it was for %s', (_, index, openWater) => {
    const opened = draft()

    expect(markOpenWater(opened, opened.stations[index].key, openWater)).toBe(
      opened,
    )
  })
})

describe('markEndOfLine', () => {
  it.each([
    [
      'marks station 3.0',
      0,
      true,
      [
        [false, true],
        [true, false],
        [false, true],
      ],
    ],
    [
      'marks station 3.1, which stays in open water',
      1,
      true,
      [
        [false, false],
        [true, true],
        [false, true],
      ],
    ],
    [
      'unmarks station 3.2',
      2,
      false,
      [
        [false, false],
        [true, false],
        [false, false],
      ],
    ],
  ])('%s, and no other station', (_, index, endOfLine, expected) => {
    const opened = draft()

    expect(
      marks(markEndOfLine(opened, opened.stations[index].key, endOfLine)),
    ).toEqual(expected)
  })

  it.each([
    ['station 3.2, already an end of line', 2, true],
    ['station 3.0, already not an end of line', 0, false],
  ])('leaves the draft as it was for %s', (_, index, endOfLine) => {
    const opened = draft()

    expect(markEndOfLine(opened, opened.stations[index].key, endOfLine)).toBe(
      opened,
    )
  })
})
