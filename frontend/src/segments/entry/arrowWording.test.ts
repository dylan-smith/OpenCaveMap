import { describe, expect, it } from 'vitest'
import type { LineMarker } from '../api'
import {
  arrowHeading,
  arrowText,
  colourChoices,
  directionChoices,
} from './arrowWording'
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
      { id: 101, depth: 3, note: null },
      { id: 102, depth: 12, note: null },
      { id: 103, depth: 7, note: null },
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
        azimuth: 350,
        type: 'permanent',
        note: null,
        lineMarkers,
      },
    ],
  })
}

describe('arrowText', () => {
  it.each([
    [
      'its colour, shot, the station it points towards and its note',
      { colour: 'white', direction: 'towardsTo', note: 'Exit 200m' },
      'White arrow · Shot 3.2 · Points towards Station 3.2 · Exit 200m',
    ],
    [
      'no note where it has none',
      { colour: 'red', direction: 'towardsFrom', note: null },
      'Red arrow · Shot 3.2 · Points towards Station 3.1',
    ],
    [
      'no note where it is blank',
      { colour: 'black', direction: 'towardsFrom', note: '  ' },
      'Black arrow · Shot 3.2 · Points towards Station 3.1',
    ],
  ] as const)('words an arrow with %s', (_, lineMarker, expected) => {
    const from = draft([{ id: 301, position: 0.5, ...lineMarker }])

    expect(arrowText(from, from.shots[1].lineMarkers[0].key)).toBe(expected)
  })

  it('words nothing for an arrow that has gone', () => {
    expect(arrowText(draft([]), 'line-marker-removed')).toBeUndefined()
  })
})

describe('the panel’s wording', () => {
  it('heads the panel with the arrow’s shot', () => {
    expect(arrowHeading(draft([]), 1)).toBe('Arrow on Shot 3.2')
  })

  it('offers each direction by the station it points towards', () => {
    expect(directionChoices(draft([]), 1)).toEqual([
      { value: 'towardsFrom', label: 'Points towards Station 3.1' },
      { value: 'towardsTo', label: 'Points towards Station 3.2' },
    ])
  })

  it('offers every colour by its name', () => {
    expect(colourChoices.map(({ label }) => label)).toEqual([
      'White',
      'Yellow',
      'Orange',
      'Red',
      'Pink',
      'Green',
      'Blue',
      'Black',
    ])
  })
})
