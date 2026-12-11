import { describe, expect, it } from 'vitest'
import { denseRows, readingTitle, segmentLine } from './denseRows'
import { toDraft } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Two stations and the shot between them, with the readings typed as text.
function draft(
  typed: { depths: string[]; distance: string; azimuth: string },
  unitSystem: Draft['unitSystem'] = 'metric',
): Draft {
  const opened = toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: null,
    unitSystem,
    stations: [
      { id: 101, depth: null, note: 'Line arrow' },
      { id: 102, depth: null, note: null },
    ],
    shots: [{ id: 201, distance: null, azimuth: null, note: 'Restriction' }],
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

describe('denseRows', () => {
  it.each([
    [
      'readings in metres',
      draft({ depths: ['3', '12.4'], distance: '30', azimuth: '087' }),
      [
        'Station 3.0 | depth 3 m',
        'Shot 3.1 | distance 30 m | azimuth 087°',
        'Station 3.1 | depth 12.4 m',
      ],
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
    ],
    [
      'blank readings as a dash',
      draft({ depths: ['', '  '], distance: '', azimuth: '' }),
      [
        'Station 3.0 | depth –',
        'Shot 3.1 | distance – | azimuth –',
        'Station 3.1 | depth –',
      ],
    ],
    [
      'half-typed readings as typed',
      draft({ depths: ['3.', ' 12 '], distance: '1O', azimuth: '-' }),
      [
        'Station 3.0 | depth 3. m',
        'Shot 3.1 | distance 1O m | azimuth -°',
        'Station 3.1 | depth 12 m',
      ],
    ],
  ])('lists %s, in order along the segment', (_, typed, expected) => {
    expect(said(denseRows(typed))).toEqual(expected)
  })

  it('gives each row its kind, its number without the word, and its note', () => {
    const rows = denseRows(
      draft({ depths: ['', ''], distance: '', azimuth: '' }),
    )
    expect(rows.map(({ kind, number, note }) => [kind, number, note])).toEqual([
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
