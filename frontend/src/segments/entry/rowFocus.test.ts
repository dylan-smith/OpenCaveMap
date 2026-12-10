import { describe, expect, it } from 'vitest'
import { mapHighlight } from './rowFocus'
import { toDraft } from './segmentDraft'

// Three stations and the two shots between them. Row keys come from a counter, so the table names rows by position.
const draft = toDraft({
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: 'Side passage',
  note: null,
  unitSystem: 'metric',
  stations: [
    { id: 101, depth: 3, note: null },
    { id: 102, depth: 12, note: null },
    { id: 103, depth: 7, note: null },
  ],
  shots: [
    { id: 201, distance: 30, azimuth: 45, note: null },
    { id: 202, distance: 8, azimuth: 350, note: null },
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
