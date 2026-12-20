import { describe, expect, it } from 'vitest'
import type { LineMarker } from '../api'
import {
  directionChoices,
  lineMarkerHeading,
  lineMarkerText,
} from './lineMarkerWording'
import { toDraft } from './segmentDraft'

// Segment 3: three stations and the two shots between them, with these line markers on shot 3.2.
function draft(lineMarkers: LineMarker[]) {
  return toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: null,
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
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 103,
        depth: 7,
        note: null,
        openWater: false,
        stationType: 'none',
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
      {
        id: 202,
        distance: 8,
        azimuth: 350,
        type: 'permanent',
        note: null,
        unsurveyedLines: [],
        lineMarkers,
      },
    ],
  })
}

describe('lineMarkerText', () => {
  it.each([
    [
      'an arrow with its color, shot, the station it points towards and its note',
      {
        type: 'arrow',
        color: 'white',
        direction: 'towardsTo',
        note: 'Exit 200m',
      },
      'White arrow · Shot 3.2 · Points towards Station 3.2 · Exit 200m',
    ],
    [
      'an arrow with no note where it has none',
      { type: 'arrow', color: 'red', direction: 'towardsFrom', note: null },
      'Red arrow · Shot 3.2 · Points towards Station 3.1',
    ],
    [
      'an arrow with no note where it is blank',
      { type: 'arrow', color: 'black', direction: 'towardsFrom', note: '  ' },
      'Black arrow · Shot 3.2 · Points towards Station 3.1',
    ],
    [
      'a cookie with its color, shot and note, and no direction',
      { type: 'cookie', color: 'red', direction: null, note: 'Exit' },
      'Red cookie · Shot 3.2 · Exit',
    ],
    [
      'a REM with its color and shot',
      { type: 'rem', color: 'red', direction: null, note: null },
      'Red REM · Shot 3.2',
    ],
  ] as const)('words %s', (_, lineMarker, expected) => {
    const from = draft([{ id: 301, position: 0.5, ...lineMarker }])

    expect(lineMarkerText(from, from.shots[1].lineMarkers[0].key)).toBe(
      expected,
    )
  })

  it('words nothing for a line marker that has gone', () => {
    expect(lineMarkerText(draft([]), 'line-marker-removed')).toBeUndefined()
  })
})

describe('the panel’s wording', () => {
  it.each([
    ['arrow', 'Arrow on Shot 3.2'],
    ['cookie', 'Cookie on Shot 3.2'],
    ['rem', 'REM on Shot 3.2'],
  ] as const)(
    'heads the panel of a line marker of type %s with its type and shot',
    (type, expected) => {
      expect(lineMarkerHeading(draft([]), 1, type)).toBe(expected)
    },
  )

  it('offers each direction by the station it points towards', () => {
    expect(directionChoices(draft([]), 1)).toEqual([
      { value: 'towardsFrom', label: 'Points towards Station 3.1' },
      { value: 'towardsTo', label: 'Points towards Station 3.2' },
    ])
  })
})
