import { describe, expect, it } from 'vitest'
import type { UnitSystem } from '../../projects/api'
import type { Segment } from '../api'
import {
  appendShotAndStation,
  changeShot,
  changeShotType,
  changeStation,
  draftReadings,
  focusAfterRemoving,
  insertStationAfter,
  markOpenWater,
  newShot,
  newStation,
  readingOrder,
  removeStationAt,
  rowField,
  shotRemovedWith,
  toDraft,
  toRequest,
} from './segmentDraft'
import type { Draft } from './segmentDraft'

// A saved segment of three stations, the second in open water, and the two shots between them, the second with an
// arrow. The notes name the rows, so a test can tell them apart without their keys, which come from a counter and
// differ from test to test.
function savedSegment(unitSystem: UnitSystem = 'metric'): Segment {
  return {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: 'Silty',
    unitSystem,
    stations: [
      { id: 101, depth: 3, note: 'S0', openWater: false },
      { id: 102, depth: 12.345, note: 'S1', openWater: true },
      { id: 103, depth: 7, note: 'S2', openWater: false },
    ],
    shots: [
      {
        id: 201,
        distance: 30,
        azimuth: 45,
        type: 'jump',
        note: 'A',
        unsurveyedLines: [],
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8.125,
        azimuth: 359.5,
        type: 'permanent',
        note: 'B',
        unsurveyedLines: [],
        lineMarkers: [
          {
            id: 301,
            position: 0.4,
            direction: 'towardsTo',
            color: 'blue',
            note: 'Exit',
          },
        ],
      },
    ],
  }
}

// A new segment, as the API supplies it: two stations, the shot between them, and nothing typed.
function blankSegment(): Segment {
  return {
    id: null,
    number: 4,
    surveyDate: null,
    name: null,
    note: null,
    unitSystem: 'metric',
    stations: [
      { id: null, depth: null, note: null, openWater: false },
      { id: null, depth: null, note: null, openWater: false },
    ],
    shots: [
      {
        id: null,
        distance: null,
        azimuth: null,
        type: 'permanent',
        note: null,
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ],
  }
}

// The draft's rows by their notes, with a * on a shot flagged for review, so drafts compare without their keys.
function outline(draft: Draft) {
  return {
    stations: draft.stations.map((station) => station.note),
    shots: draft.shots.map((shot) =>
      shot.review ? `${shot.note}*` : shot.note,
    ),
  }
}

describe('toDraft and toRequest', () => {
  it('shows a saved depth and distance rounded, an azimuth as it comes, and a missing value as blank', () => {
    const draft = toDraft(savedSegment())
    const blank = toDraft(blankSegment())

    expect(draft.stations.map((station) => station.depth)).toEqual([
      '3',
      '12.35',
      '7',
    ])
    expect(draft.shots.map((shot) => [shot.distance, shot.azimuth])).toEqual([
      ['30', '45'],
      ['8.13', '359.5'],
    ])
    expect(blank).toMatchObject({ name: '', note: '' })
    expect(blank.stations[0]).toMatchObject({ depth: '', note: '' })
    expect(blank.shots[0]).toMatchObject({
      distance: '',
      azimuth: '',
      note: '',
    })
  })

  // Today is 2026-12-09. Only a new segment, which has no id yet, starts on it.
  it.each([
    ['a new segment', '2026-12-09', blankSegment()],
    ['a saved segment', '2026-11-21', savedSegment()],
    [
      'a saved segment with no survey date',
      '',
      { ...savedSegment(), surveyDate: null },
    ],
  ])('starts %s on survey date "%s"', (_, surveyDate, segment) => {
    expect(toDraft(segment, '2026-12-09').surveyDate).toBe(surveyDate)
  })

  it('sends a saved segment back exactly as the API sent it when nothing was changed', () => {
    expect(toRequest(toDraft(savedSegment()))).toEqual({
      surveyDate: '2026-11-21',
      name: 'Side passage',
      note: 'Silty',
      unitSystem: 'metric',
      stations: [
        { id: 101, depth: 3, note: 'S0', openWater: false },
        { id: 102, depth: 12.345, note: 'S1', openWater: true },
        { id: 103, depth: 7, note: 'S2', openWater: false },
      ],
      shots: [
        {
          id: 201,
          distance: 30,
          azimuth: 45,
          type: 'jump',
          note: 'A',
          unsurveyedLines: [],
          lineMarkers: [],
        },
        {
          id: 202,
          distance: 8.125,
          azimuth: 359.5,
          type: 'permanent',
          note: 'B',
          unsurveyedLines: [],
          lineMarkers: [
            {
              id: 301,
              position: 0.4,
              direction: 'towardsTo',
              color: 'blue',
              note: 'Exit',
            },
          ],
        },
      ],
    })
  })

  it('sends a blank survey date as missing', () => {
    const draft = { ...toDraft(savedSegment()), surveyDate: '' }

    expect(toRequest(draft).surveyDate).toBeNull()
  })

  // The same text typed as a depth, a distance and an azimuth, on rows with nothing saved.
  function typed(text: string) {
    const draft = toDraft(blankSegment())
    draft.stations[0].depth = text
    draft.shots[0].distance = text
    draft.shots[0].azimuth = text
    return draft
  }

  it.each([
    ['12.5', 12.5],
    ['7', 7],
    ['045', 45],
    [' 7 ', 7],
    ['0', 0],
    ['-2', -2],
    ['.5', 0.5],
    ['-.5', -0.5],
    ['12.', 12],
    // A typed reading is sent as typed, never rounded.
    ['12.345', 12.345],
    ['', null],
    ['   ', null],
  ])('reads %j as the number %j', (text, reading) => {
    const draft = typed(text)
    const request = toRequest(draft)

    expect(request.stations[0].depth).toBe(reading)
    expect(request.shots[0].distance).toBe(reading)
    expect(request.shots[0].azimuth).toBe(reading)
  })

  it.each([
    ['1,000'],
    ['12,5'],
    ['1 000'],
    ['1e3'],
    ['+5'],
    ['12.5.1'],
    ['0x10'],
    ['Infinity'],
    ['NaN'],
    ['N'],
    ['-'],
    ['.'],
  ])('reads %j as not a number, for each kind of reading', (text) => {
    const request = toRequest(typed(text))

    // The screen doesn't send these (see unreadableReadings), but if it did, JSON would carry them as null.
    expect(request.stations[0].depth).toBeNaN()
    expect(request.shots[0].distance).toBeNaN()
    expect(request.shots[0].azimuth).toBeNaN()
  })

  // A depth or distance is shown rounded. While the text still reads as the number shown, the saved one goes back.
  it.each([
    ['metric', 12.345, '12.35', 12.345],
    ['metric', 12.345, ' 12.350 ', 12.345],
    ['metric', 12.345, '12.34', 12.34],
    ['metric', 12.345, '12.4', 12.4],
    ['metric', 12.345, '', null],
    ['metric', 0.004, '0', 0.004],
    ['imperial', 40.35433070866142, '40.4', 40.35433070866142],
    ['imperial', 40.35433070866142, '40.35', 40.35],
  ] as const)(
    'sends a saved %s length of %d, typed as %j, as %j',
    (unitSystem, saved, text, sent) => {
      const segment = savedSegment(unitSystem)
      segment.stations[0].depth = saved
      segment.shots[0].distance = saved
      const draft = toDraft(segment)
      draft.stations[0].depth = text
      draft.shots[0].distance = text

      const request = toRequest(draft)

      expect(request.stations[0].depth).toBe(sent)
      expect(request.shots[0].distance).toBe(sent)
    },
  )
})

describe('draftReadings', () => {
  it("carries each shot's type and each station's open water to the readings the segment map is drawn from", () => {
    const readings = draftReadings(toDraft(savedSegment()))

    expect(readings.shots.map((shot) => shot.type)).toEqual([
      'jump',
      'permanent',
    ])
    expect(readings.stations.map((station) => station.openWater)).toEqual([
      false,
      true,
      false,
    ])
  })
})

describe('inserting and removing stations', () => {
  it.each([
    [0, ['S0', 'new', 'S1', 'S2'], ['new', 'A*', 'B']],
    [1, ['S0', 'S1', 'new', 'S2'], ['A', 'new', 'B*']],
    [2, ['S0', 'S1', 'S2', 'new'], ['A', 'B', 'new']],
  ])(
    'inserts after station %d, flagging the shot that now leaves the new station',
    (index, stations, shots) => {
      const draft = toDraft(savedSegment())

      const inserted = insertStationAfter(
        draft,
        index,
        { ...newStation(), note: 'new' },
        { ...newShot(), note: 'new' },
      )

      expect(outline(inserted)).toEqual({ stations, shots })
    },
  )

  it.each([
    [0, ['S1', 'S2'], ['B'], 'A'],
    [1, ['S0', 'S2'], ['B*'], 'A'],
    [2, ['S0', 'S1'], ['A'], 'B'],
  ])(
    'removes station %d with its shot, flagging the shot that now leaves the station before it',
    (index, stations, shots, removedShot) => {
      const draft = toDraft(savedSegment())

      expect(shotRemovedWith(draft, index)?.note).toBe(removedShot)
      expect(outline(removeStationAt(draft, index))).toEqual({
        stations,
        shots,
      })
    },
  )

  it.each([
    [0, 1],
    [1, 0],
    [2, 1],
  ])(
    'after removing station %d, moves to the depth of the station that was %d',
    (index, focused) => {
      const draft = toDraft(savedSegment())

      expect(focusAfterRemoving(draft, index)).toBe(
        rowField(draft.stations[focused].key, 'depth'),
      )
    },
  )

  // Saved shot A is a jump shot and B a permanent shot. A new shot is a permanent shot wherever it goes, even where
  // it splits the jump shot A, and every other shot keeps its own type.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      ['permanent', 'jump', 'permanent'],
    ],
    [
      'inserting after station 2',
      (draft: Draft) => insertStationAfter(draft, 2, newStation(), newShot()),
      ['jump', 'permanent', 'permanent'],
    ],
    [
      'appending',
      (draft: Draft) => appendShotAndStation(draft, newStation(), newShot()),
      ['jump', 'permanent', 'permanent'],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      ['permanent'],
    ],
    [
      'removing station 2',
      (draft: Draft) => removeStationAt(draft, 2),
      ['jump'],
    ],
  ])('gives the shots these types after %s', (_, change, types) => {
    const changed = change(toDraft(savedSegment()))

    expect(changed.shots.map((shot) => shot.type)).toEqual(types)
  })

  // Saved station 3.1 is in open water. A new station isn't, wherever it goes, and a station removed takes its mark
  // with it.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      [false, false, true, false],
    ],
    [
      'inserting after station 1',
      (draft: Draft) => insertStationAfter(draft, 1, newStation(), newShot()),
      [false, true, false, false],
    ],
    [
      'appending',
      (draft: Draft) => appendShotAndStation(draft, newStation(), newShot()),
      [false, true, false, false],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      [false, false],
    ],
  ])(
    'gives the stations these open water marks after %s',
    (_, change, marks) => {
      const changed = change(toDraft(savedSegment()))

      expect(changed.stations.map((station) => station.openWater)).toEqual(
        marks,
      )
    },
  )

  // Each shot's line markers by their notes. They are held on the shot's row, so they go where it goes, stay on it when
  // it is flagged, and go only with it. Its unsurveyed lines are held the same way, and are checked beside them.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      [[], [], ['Exit']],
    ],
    [
      'inserting after station 1',
      (draft: Draft) => insertStationAfter(draft, 1, newStation(), newShot()),
      [[], [], ['Exit']],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      [['Exit']],
    ],
    ['removing station 2', (draft: Draft) => removeStationAt(draft, 2), [[]]],
    [
      'marking shot 3.2 as a jump shot',
      (draft: Draft) => changeShotType(draft, draft.shots[1].key, 'jump'),
      [[], ['Exit']],
    ],
    [
      'clearing shot 3.2’s distance and azimuth',
      (draft: Draft) =>
        changeShot(draft, draft.shots[1].key, { distance: '', azimuth: '' }),
      [[], ['Exit']],
    ],
  ])(
    "keeps each shot's line markers and unsurveyed lines on it after %s",
    (_, change, notes) => {
      const segment = savedSegment()
      segment.shots[1].unsurveyedLines = [
        {
          id: 401,
          position: 0.25,
          offsetDistance: 3,
          offsetDirection: 90,
          direction: 45,
          note: 'Exit',
        },
      ]
      const draft = toDraft(segment)
      const unsurveyedLine = draft.shots[1].unsurveyedLines[0]

      const changed = change(draft)

      expect(
        changed.shots.map((shot) => shot.lineMarkers.map(({ note }) => note)),
      ).toEqual(notes)
      // Unchanged, so at the same fraction along the shot's new course, with the same distance and directions.
      expect(changed.shots.map((shot) => shot.unsurveyedLines)).toEqual(
        notes.map((onShot) => (onShot.length === 0 ? [] : [unsurveyedLine])),
      )
    },
  )

  it('appends a shot and station at the end', () => {
    const draft = toDraft(savedSegment())

    const appended = appendShotAndStation(
      draft,
      { ...newStation(), note: 'new' },
      { ...newShot(), note: 'new' },
    )

    expect(outline(appended)).toEqual({
      stations: ['S0', 'S1', 'S2', 'new'],
      shots: ['A', 'B', 'new'],
    })
  })
})

describe('changing a row', () => {
  it('changes only the station with the key', () => {
    const draft = toDraft(savedSegment())

    const changed = changeStation(draft, draft.stations[1].key, {
      depth: '9',
    })

    expect(changed.stations.map((station) => station.depth)).toEqual([
      '3',
      '9',
      '7',
    ])
  })

  // A flagged shot is dealt with by editing its distance or azimuth, not its note.
  it.each([
    [{ distance: '9' }, 'A'],
    [{ azimuth: '90' }, 'A'],
    [{ distance: '9', note: 'Low' }, 'Low'],
    [{ note: 'Low' }, 'Low*'],
    [{ type: 'permanent' as const }, 'A*'],
  ])(
    'changes only the shot with the key, for %j, leaving it as %j',
    (changes, outlined) => {
      const draft = toDraft(savedSegment())
      draft.shots = draft.shots.map((shot) => ({ ...shot, review: true }))

      const changed = changeShot(draft, draft.shots[0].key, changes)

      expect(outline(changed).shots).toEqual([outlined, 'B*'])
      expect(changed.shots[0]).toMatchObject(changes)
    },
  )
})

// Shot 3.1 is a jump shot and shot 3.2 a permanent shot.
describe('changeShotType', () => {
  it.each([
    [
      'shot 3.1 to permanent',
      0,
      'permanent' as const,
      ['permanent', 'permanent'],
    ],
    ['shot 3.2 to jump', 1, 'jump' as const, ['jump', 'jump']],
  ])('changes %s, and no other shot', (_, index, type, types) => {
    const draft = toDraft(savedSegment())

    const changed = changeShotType(draft, draft.shots[index].key, type)

    expect(changed.shots.map((shot) => shot.type)).toEqual(types)
  })

  it.each([
    ['shot 3.1, already a jump shot', 0, 'jump' as const],
    ['shot 3.2, already a permanent shot', 1, 'permanent' as const],
  ])('leaves the draft as it was for %s', (_, index, type) => {
    const draft = toDraft(savedSegment())

    expect(changeShotType(draft, draft.shots[index].key, type)).toBe(draft)
  })
})

// Station 3.1 is in open water, and stations 3.0 and 3.2 aren't.
describe('markOpenWater', () => {
  it.each([
    ['marks station 3.0', 0, true, [true, true, false]],
    ['unmarks station 3.1', 1, false, [false, false, false]],
  ])('%s, and no other station', (_, index, openWater, marks) => {
    const draft = toDraft(savedSegment())

    const changed = markOpenWater(draft, draft.stations[index].key, openWater)

    expect(changed.stations.map((station) => station.openWater)).toEqual(marks)
  })

  it.each([
    ['station 3.1, already in open water', 1, true],
    ['station 3.2, already not in open water', 2, false],
  ])('leaves the draft as it was for %s', (_, index, openWater) => {
    const draft = toDraft(savedSegment())

    expect(markOpenWater(draft, draft.stations[index].key, openWater)).toBe(
      draft,
    )
  })
})

describe('readingOrder', () => {
  it.each([
    [
      'two stations',
      toDraft(blankSegment()),
      ({ stations: [s0, s1], shots: [a] }: Draft) => [
        rowField(s0.key, 'depth'),
        rowField(a.key, 'distance'),
        rowField(a.key, 'azimuth'),
        rowField(s1.key, 'depth'),
      ],
    ],
    [
      'three stations',
      toDraft(savedSegment()),
      ({ stations: [s0, s1, s2], shots: [a, b] }: Draft) => [
        rowField(s0.key, 'depth'),
        rowField(a.key, 'distance'),
        rowField(a.key, 'azimuth'),
        rowField(s1.key, 'depth'),
        rowField(b.key, 'distance'),
        rowField(b.key, 'azimuth'),
        rowField(s2.key, 'depth'),
      ],
    ],
  ])(
    'orders %s by each depth and the shot leaving it, ending with the last depth',
    (_case, draft, order) => {
      expect(readingOrder(draft)).toEqual(order(draft))
    },
  )
})
