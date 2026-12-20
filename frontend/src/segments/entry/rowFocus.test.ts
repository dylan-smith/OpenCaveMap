import { describe, expect, it } from 'vitest'
import {
  highlightedRow,
  mapHighlight,
  mapTargetRow,
  mapTargetText,
} from './rowFocus'
import { toDraft } from './segmentDraft'

// Three stations and the two shots between them, the second with an arrow and an unsurveyed line. Row keys come from a
// counter, so the table names rows by position.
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
      unsurveyedLines: [
        {
          id: 401,
          position: 0.5,
          offsetDistance: 3,
          offsetDirection: 90,
          direction: 45,
          note: null,
        },
      ],
      lineMarkers: [
        {
          id: 301,
          position: 0.5,
          type: 'arrow',
          direction: 'towardsTo',
          color: 'white',
          note: null,
        },
      ],
    },
  ],
})

describe('mapHighlight', () => {
  it.each([
    ['the first station', draft.stations[0].key, { station: 0 }],
    ['the last station', draft.stations[2].key, { station: 2 }],
    ['the first shot', draft.shots[0].key, { shot: 0 }],
    ['the second shot', draft.shots[1].key, { shot: 1 }],
    ['no row', null, undefined],
    ['a row no longer in the draft', 'row-removed', undefined],
  ])('highlights %s', (_, rowKey, expected) => {
    expect(mapHighlight(draft, rowKey)).toEqual(expected)
  })
})

describe('mapTargetRow', () => {
  it.each([
    ['the first station', { station: 0 }, draft.stations[0].key],
    ['the last station', { station: 2 }, draft.stations[2].key],
    ['the second shot', { shot: 1 }, draft.shots[1].key],
    ['a station the draft hasn’t got', { station: 3 }, null],
    ['a shot the draft hasn’t got', { shot: 2 }, null],
    [
      'the shot a line marker is on',
      { lineMarker: draft.shots[1].lineMarkers[0].key },
      draft.shots[1].key,
    ],
    [
      'a line marker the draft hasn’t got',
      { lineMarker: 'line-marker-removed' },
      null,
    ],
    [
      'the shot an unsurveyed line is off',
      { unsurveyedLine: draft.shots[1].unsurveyedLines[0].key },
      draft.shots[1].key,
    ],
    [
      'an unsurveyed line the draft hasn’t got',
      { unsurveyedLine: 'unsurveyed-line-removed' },
      null,
    ],
  ])('finds the row of %s', (_, target, expected) => {
    expect(mapTargetRow(draft, target)).toBe(expected)
  })
})

describe('mapTargetText', () => {
  // Each is worded in full by its own wording's tests (see rowText, lineMarkerText and unsurveyedLineText).
  it.each([
    ['a shot by its row', { shot: 1 }, 'Shot 3.2 · 8 m · 350°'],
    [
      'a line marker by itself',
      { lineMarker: draft.shots[1].lineMarkers[0].key },
      'White arrow · Shot 3.2 · Points towards Station 3.2',
    ],
    [
      'an unsurveyed line by itself',
      { unsurveyedLine: draft.shots[1].unsurveyedLines[0].key },
      'Unsurveyed line · 3 m off Shot 3.2 · heading 45°',
    ],
  ])('words %s', (_, target, expected) => {
    expect(mapTargetText(draft, target, draft.shots[1].key)).toBe(expected)
  })
})

describe('highlightedRow', () => {
  it.each([
    ['nothing focused, hovered or in a menu', null, null, null, null],
    ['the focused row alone', 'row-focused', null, null, 'row-focused'],
    ['the row hovered alone', null, 'row-hovered', null, 'row-hovered'],
    [
      'the row hovered over the focused one',
      'row-focused',
      'row-hovered',
      null,
      'row-hovered',
    ],
    ['the menu’s row alone', null, null, 'row-menu', 'row-menu'],
    [
      'the menu’s row over the focused one',
      'row-focused',
      null,
      'row-menu',
      'row-menu',
    ],
    [
      'the menu’s row over the one hovered',
      null,
      'row-hovered',
      'row-menu',
      'row-menu',
    ],
    [
      'the menu’s row over the focused and hovered ones',
      'row-focused',
      'row-hovered',
      'row-menu',
      'row-menu',
    ],
  ])('highlights %s', (_, focused, hovered, menu, expected) => {
    expect(highlightedRow(focused, hovered, menu)).toBe(expected)
  })
})
