import { describe, expect, it } from 'vitest'
import { toDraft } from './segmentDraft'
import { stationMenu } from './stationMenuState'

// Two stations, the second in open water and an end of line, and the shot between them. Row keys come from a counter,
// so the table names the stations by position.
const draft = toDraft({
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
      stationType: 'endOfLine',
      connections: [],
    },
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
  ],
})
const [first, second] = draft.stations.map((station) => station.key)
const at = { x: 120, y: 80 }

describe('stationMenu', () => {
  it.each([
    ['nothing with no draft', null, { row: first, at }, null],
    ['nothing with no menu opened', draft, null, null],
    [
      'the opened station’s label and its items to mark it, where it was opened',
      draft,
      { row: first, at },
      {
        row: first,
        label: 'Station 3.0',
        items: [
          { text: 'Mark as open water', change: { openWater: true } },
          { text: 'Mark as end of line', change: { stationType: 'endOfLine' } },
          { text: 'Mark as T', change: { stationType: 't' } },
        ],
        at,
      },
    ],
    [
      'the items to unmark a station in open water and an end of line',
      draft,
      { row: second, at },
      {
        row: second,
        label: 'Station 3.1',
        items: [
          { text: 'Unmark as open water', change: { openWater: false } },
          { text: 'Unmark as end of line', change: { stationType: 'none' } },
          { text: 'Mark as T', change: { stationType: 't' } },
        ],
        at,
      },
    ],
    [
      'nothing for a station gone from the draft',
      draft,
      { row: 'row-removed', at },
      null,
    ],
  ])('shows %s', (_, from, place, expected) => {
    expect(stationMenu(from, place)).toEqual(expected)
  })
})
