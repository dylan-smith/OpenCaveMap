import { describe, expect, it } from 'vitest'
import type { ShotType, StationType } from '../api'
import {
  denseRows,
  infoText,
  readingTitle,
  rowMarks,
  rowText,
  segmentLine,
} from './denseRows'
import { toDraft } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Two stations and the shot between them, of the given type, with the readings typed as text. With openWater, the first
// station is in open water.
function draft(
  typed: { depths: string[]; distance: string; azimuth: string },
  unitSystem: Draft['unitSystem'] = 'metric',
  type: ShotType = 'permanent',
  openWater = false,
): Draft {
  const opened = toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: null,
    unitSystem,
    stations: [
      {
        id: 101,
        depth: null,
        note: 'Line arrow',
        openWater,
        stationType: 'none',
        connections: [],
      },
      {
        id: 102,
        depth: null,
        note: null,
        openWater: false,
        stationType: 'none',
        connections: [],
      },
    ],
    shots: [
      {
        id: 201,
        distance: null,
        azimuth: null,
        type,
        note: 'Restriction',
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ],
  })
  return {
    ...opened,
    stations: opened.stations.map((station, index) => ({
      ...station,
      depth: typed.depths[index],
    })),
    shots: [
      { ...opened.shots[0], distance: typed.distance, azimuth: typed.azimuth },
    ],
  }
}

// What each row says, each reading in order with its field, without the row keys, which come from a counter.
function said(rows: ReturnType<typeof denseRows>) {
  return rows.map(({ label, readings }) =>
    [label, ...readings.map(({ field, text }) => `${field} ${text}`)].join(
      ' | ',
    ),
  )
}

// Each case: what the dense list's rows say, and what the segment map's tooltip says for each of them.
const cases: [string, Draft, string[], string[]][] = [
  [
    'readings in metres',
    draft({ depths: ['3', '12.4'], distance: '30', azimuth: '087' }),
    [
      'Station 3.0 | depth 3 m',
      'Shot 3.1 | distance 30 m | azimuth 087°',
      'Station 3.1 | depth 12.4 m',
    ],
    ['Station 3.0 · 3 m', 'Shot 3.1 · 30 m · 087°', 'Station 3.1 · 12.4 m'],
  ],
  [
    'readings in feet',
    draft(
      { depths: ['10', '40.5'], distance: '98', azimuth: '45' },
      'imperial',
    ),
    [
      'Station 3.0 | depth 10 ft',
      'Shot 3.1 | distance 98 ft | azimuth 45°',
      'Station 3.1 | depth 40.5 ft',
    ],
    ['Station 3.0 · 10 ft', 'Shot 3.1 · 98 ft · 45°', 'Station 3.1 · 40.5 ft'],
  ],
  [
    'blank readings as a dash',
    draft({ depths: ['', '  '], distance: '', azimuth: '' }),
    [
      'Station 3.0 | depth –',
      'Shot 3.1 | distance – | azimuth –',
      'Station 3.1 | depth –',
    ],
    ['Station 3.0 · –', 'Shot 3.1 · – · –', 'Station 3.1 · –'],
  ],
  [
    'half-typed readings as typed',
    draft({ depths: ['3.', ' 12 '], distance: '1O', azimuth: '-' }),
    [
      'Station 3.0 | depth 3. m',
      'Shot 3.1 | distance 1O m | azimuth -°',
      'Station 3.1 | depth 12 m',
    ],
    ['Station 3.0 · 3. m', 'Shot 3.1 · 1O m · -°', 'Station 3.1 · 12 m'],
  ],
  [
    'a jump shot, named as one after its label',
    draft(
      { depths: ['3', '12.4'], distance: '30', azimuth: '087' },
      'metric',
      'jump',
    ),
    [
      'Station 3.0 | depth 3 m',
      'Shot 3.1 | distance 30 m | azimuth 087°',
      'Station 3.1 | depth 12.4 m',
    ],
    [
      'Station 3.0 · 3 m',
      'Shot 3.1 · Jump shot · 30 m · 087°',
      'Station 3.1 · 12.4 m',
    ],
  ],
  [
    'a station in open water, named as one after its label',
    draft(
      { depths: ['0', '12.4'], distance: '30', azimuth: '087' },
      'metric',
      'permanent',
      true,
    ),
    [
      'Station 3.0 | depth 0 m',
      'Shot 3.1 | distance 30 m | azimuth 087°',
      'Station 3.1 | depth 12.4 m',
    ],
    [
      'Station 3.0 · Open water · 0 m',
      'Shot 3.1 · 30 m · 087°',
      'Station 3.1 · 12.4 m',
    ],
  ],
]

describe('denseRows', () => {
  it.each(cases)(
    'lists %s, in order along the segment',
    (_, typed, expected) => {
      expect(said(denseRows(typed))).toEqual(expected)
    },
  )

  it('gives each row its kind, its number without the word, and what its info icon shows', () => {
    const rows = denseRows(
      draft({ depths: ['', ''], distance: '', azimuth: '' }),
    )
    expect(rows.map(({ kind, number, info }) => [kind, number, info])).toEqual([
      ['station', '3.0', 'Line arrow'],
      ['shot', '3.1', 'Restriction'],
      ['station', '3.1', ''],
    ])
  })

  it("lands a click on a station's depth and on a shot's distance", () => {
    const typed = draft({ depths: ['', ''], distance: '', azimuth: '' })
    const [first, second] = typed.stations
    const [shot] = typed.shots
    expect(denseRows(typed).map((row) => row.landsOn)).toEqual([
      `${first.key}.depth`,
      `${shot.key}.distance`,
      `${second.key}.depth`,
    ])
  })
})

describe('rowText', () => {
  it.each(cases)(
    'words %s as the dense list does',
    (_, typed, _rows, expected) => {
      const keys = denseRows(typed).map((row) => row.key)
      expect(keys.map((key) => rowText(typed, key))).toEqual(expected)
    },
  )

  it('words nothing for no row, or one that has gone', () => {
    const typed = draft({ depths: ['', ''], distance: '', azimuth: '' })
    expect(rowText(typed, null)).toBeUndefined()
    expect(rowText(typed, 'gone')).toBeUndefined()
  })
})

describe('rowMarks', () => {
  it.each<
    [
      string,
      { type: ShotType } | { openWater: boolean; stationType: StationType },
      string[],
    ]
  >([
    ['a jump shot', { type: 'jump' }, ['Jump shot']],
    ['a permanent shot', { type: 'permanent' }, []],
    [
      'a station in open water',
      { openWater: true, stationType: 'none' },
      ['Open water'],
    ],
    [
      'an end of line',
      { openWater: false, stationType: 'endOfLine' },
      ['End of line'],
    ],
    [
      'an end of line in open water, open water first',
      { openWater: true, stationType: 'endOfLine' },
      ['Open water', 'End of line'],
    ],
    ['a T', { openWater: false, stationType: 't' }, ['T']],
    [
      'a T in open water, open water first',
      { openWater: true, stationType: 't' },
      ['Open water', 'T'],
    ],
    [
      'a station with neither mark',
      { openWater: false, stationType: 'none' },
      [],
    ],
  ])('says %s', (_, row, expected) => {
    expect(rowMarks(row)).toEqual(expected)
  })
})

describe('infoText', () => {
  it.each<[string, string[], string, string]>([
    ['a mark without a note', ['Jump shot'], '', 'Jump shot'],
    ['a mark and a note', ['Open water'], 'Cenote', 'Open water\nCenote'],
    ['a note without a mark', [], 'Line arrow', 'Line arrow'],
    ['neither', [], '', ''],
  ])('says for %s', (_, marks, note, expected) => {
    expect(infoText(marks, note)).toBe(expected)
  })
})

describe('readingTitle', () => {
  it.each([
    ['a depth', { field: 'depth', text: '12.4 m' }, 'Depth: 12.4 m'],
    [
      'a distance in feet',
      { field: 'distance', text: '405.02 ft' },
      'Distance: 405.02 ft',
    ],
    ['an azimuth', { field: 'azimuth', text: '190°' }, 'Azimuth: 190°'],
    ['a blank reading by its dash', { field: 'depth', text: '–' }, 'Depth: –'],
    ['nothing for an empty cell', undefined, undefined],
  ] as const)('names %s', (_, reading, expected) => {
    expect(readingTitle(reading)).toBe(expected)
  })
})

describe('segmentLine', () => {
  const opened = draft({ depths: ['', ''], distance: '', azimuth: '' })

  it.each([
    [
      'every part',
      { note: ' Silty ' },
      { text: '2026-11-21 · Side passage', note: 'Silty' },
    ],
    [
      'no note',
      { note: '  ' },
      { text: '2026-11-21 · Side passage', note: '' },
    ],
    [
      'no name',
      { name: ' ', note: 'Silty' },
      { text: '2026-11-21', note: 'Silty' },
    ],
    [
      'no survey date',
      { surveyDate: '' },
      { text: 'No survey date · Side passage', note: '' },
    ],
  ])('says %s', (_, changes, expected) => {
    expect(segmentLine({ ...opened, ...changes })).toEqual(expected)
  })
})
