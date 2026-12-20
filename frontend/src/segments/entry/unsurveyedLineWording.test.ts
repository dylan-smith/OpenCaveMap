import { describe, expect, it } from 'vitest'
import type { UnsurveyedLine } from '../api'
import type { UnitSystem } from '../../projects/api'
import { toDraft } from './segmentDraft'
import {
  degreesText,
  offsetText,
  unsurveyedLineHeading,
  unsurveyedLinePlaceText,
  unsurveyedLineText,
} from './unsurveyedLineWording'

// Segment 3: three stations and the two shots between them, with these unsurveyed lines off shot 3.2.
function draft(unsurveyedLines: UnsurveyedLine[], unitSystem: UnitSystem) {
  return toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: null,
    note: null,
    unitSystem,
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
        unsurveyedLines,
        lineMarkers: [],
      },
    ],
  })
}

describe('offsetText', () => {
  it.each([
    ['metres, to two decimals', 3.254, 'metric', '3.25 m'],
    ['feet, to one decimal', 10.66, 'imperial', '10.7 ft'],
    ['no distance', 0, 'metric', '0 m'],
  ] as const)('words a distance in %s', (_, distance, unitSystem, expected) => {
    expect(offsetText(distance, unitSystem)).toBe(expected)
  })
})

describe('degreesText', () => {
  it.each([
    ['whole degrees', 45, '45°'],
    ['a fraction, rounded', 44.6, '45°'],
    ['north', 0, '0°'],
    ['just short of north, rounded to north', 359.6, '0°'],
  ])('words %s', (_, direction, expected) => {
    expect(degreesText(direction)).toBe(expected)
  })
})

describe('the panel’s wording', () => {
  it('heads the panel with the shot the line is off', () => {
    expect(unsurveyedLineHeading(draft([], 'metric'), 1)).toBe(
      'Unsurveyed line off Shot 3.2',
    )
  })

  it.each([
    [
      'in metres',
      'metric',
      { offset: '3.25 m off the surveyed line', direction: 'Heading 45°' },
    ],
    [
      'in feet',
      'imperial',
      { offset: '3.3 ft off the surveyed line', direction: 'Heading 45°' },
    ],
  ] as const)(
    'says how far the line is off and which way it heads, %s',
    (_, unitSystem, expected) => {
      expect(
        unsurveyedLinePlaceText(
          { offsetDistance: 3.254, direction: 44.6 },
          unitSystem,
        ),
      ).toEqual(expected)
    },
  )
})

describe('unsurveyedLineText', () => {
  const line = {
    id: 401,
    position: 0.5,
    offsetDistance: 3,
    offsetDirection: 90,
    direction: 45,
  }

  it.each([
    [
      'its distance off its shot, its direction and its note',
      'Red line',
      'Unsurveyed line · 3 m off Shot 3.2 · heading 45° · Red line',
    ],
    [
      'no note where it has none',
      null,
      'Unsurveyed line · 3 m off Shot 3.2 · heading 45°',
    ],
    [
      'no note where it is blank',
      '  ',
      'Unsurveyed line · 3 m off Shot 3.2 · heading 45°',
    ],
  ])('words an unsurveyed line with %s', (_, note, expected) => {
    const from = draft([{ ...line, note }], 'metric')

    expect(unsurveyedLineText(from, from.shots[1].unsurveyedLines[0].key)).toBe(
      expected,
    )
  })

  it('words nothing for an unsurveyed line that has gone', () => {
    expect(
      unsurveyedLineText(draft([], 'metric'), 'unsurveyed-line-removed'),
    ).toBeUndefined()
  })
})
