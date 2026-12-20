import { describe, expect, it } from 'vitest'
import {
  clearMessages,
  fieldsChangedAtStation,
  fieldsRemovedWith,
  placeMessages,
  rejectionSummary,
  shotsToCheck,
  unreadableEntries,
} from './messages'
import type { Messages } from './messages'
import { rowField, toDraft } from './segmentDraft'
import type { Draft } from './segmentDraft'

// A saved segment of three stations and the two shots between them, with an arrow on shot 3.1 and a cookie on shot
// 3.2.
function savedDraft(): Draft {
  return toDraft({
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: 'Silty',
    unitSystem: 'metric',
    stations: [
      {
        id: 101,
        depth: 3,
        note: 'S0',
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 102,
        depth: 12.345,
        note: 'S1',
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 103,
        depth: 7,
        note: 'S2',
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
        note: 'A',
        unsurveyedLines: [],
        lineMarkers: [
          {
            id: 301,
            position: 0.5,
            type: 'arrow',
            direction: 'towardsTo',
            color: 'red',
            note: null,
          },
        ],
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
            id: 302,
            position: 0.5,
            type: 'cookie',
            direction: null,
            color: 'red',
            note: null,
          },
        ],
      },
    ],
  })
}

describe('placeMessages', () => {
  it.each([
    ['surveyDate', () => 'surveyDate'],
    ['name', () => 'name'],
    ['note', () => 'note'],
    ['stations[0].depth', (d: Draft) => rowField(d.stations[0].key, 'depth')],
    ['stations[2].note', (d: Draft) => rowField(d.stations[2].key, 'note')],
    ['shots[0].distance', (d: Draft) => rowField(d.shots[0].key, 'distance')],
    ['shots[1].azimuth', (d: Draft) => rowField(d.shots[1].key, 'azimuth')],
    ['shots[1].note', (d: Draft) => rowField(d.shots[1].key, 'note')],
  ])('places the messages for %s on its field', (path, field) => {
    const sent = savedDraft()

    expect(placeMessages(sent, { [path]: ['First.', 'Second.'] })).toEqual({
      fields: { [field(sent)]: 'First. Second.' },
      general: [],
    })
  })

  it.each([
    ['stations'],
    ['shots'],
    ['unitSystem'],
    ['stations[3].depth'],
    ['shots[2].distance'],
    ['stations[0].azimuth'],
    ['shots[0].depth'],
    ['stations[-1].depth'],
    ['stations[0]'],
  ])('keeps the messages for %s, which has no field, as general', (path) => {
    const sent = savedDraft()

    expect(placeMessages(sent, { [path]: ['First.', 'Second.'] })).toEqual({
      fields: {},
      general: ['First.', 'Second.'],
    })
  })

  it.each([
    ['shots[1].lineMarkers[0].note', 'Cookie on Shot 3.2'],
    ['shots[0].lineMarkers[0].direction', 'Arrow on Shot 3.1'],
    // A line marker the shot that was sent hasn't got.
    ['shots[0].lineMarkers[3].color', 'Shot 3.1'],
    ['shots[1].lineMarkers', 'Shot 3.2'],
  ])(
    'keeps the messages for %s as general, naming what they belong to',
    (path, owner) => {
      expect(
        placeMessages(savedDraft(), { [path]: ['First.', 'Second.'] }),
      ).toEqual({
        fields: {},
        general: [`${owner}: First.`, `${owner}: Second.`],
      })
    },
  )

  it.each([['shots[2].lineMarkers[0].note'], ['shots[1].lineMarkers[0]']])(
    'keeps the messages for %s as general as they are',
    (path) => {
      expect(
        placeMessages(savedDraft(), { [path]: ['First.'] }).general,
      ).toEqual(['First.'])
    },
  )
})

describe('clearMessages', () => {
  const both: Messages = {
    fields: { name: 'Name is wrong.', note: 'Note is wrong.' },
    general: [],
  }

  it.each([
    ['no messages', null, ['name'], null],
    ['a field with no message', both, ['surveyDate'], both],
    [
      'one of two fields',
      both,
      ['name', 'surveyDate'],
      { fields: { note: 'Note is wrong.' }, general: [] },
    ],
    ['every field', both, ['name', 'note'], null],
    [
      'every field, with a general message left',
      { ...both, general: ['Needs two stations.'] },
      ['name', 'note'],
      { fields: {}, general: ['Needs two stations.'] },
    ],
  ])('clears %s', (_case, messages, fields, remaining) => {
    expect(clearMessages(messages, fields)).toEqual(remaining)
  })

  it('returns the same messages when none of the fields had one', () => {
    expect(clearMessages(both, ['surveyDate'])).toBe(both)
  })
})

describe('fieldsChangedAtStation', () => {
  it.each([
    ['the first station', 0, [0]],
    ['a middle station', 1, [0, 1]],
    ['the last station', 2, [1]],
  ])(
    "names a depth's field and the distances of %s's shots",
    (_case, index, shots) => {
      const draft = savedDraft()
      const stationKey = draft.stations[index].key

      expect(fieldsChangedAtStation(draft, stationKey, ['depth'])).toEqual([
        rowField(stationKey, 'depth'),
        ...shots.map((shot) => rowField(draft.shots[shot].key, 'distance')),
      ])
    },
  )

  it("names only a note's field", () => {
    const draft = savedDraft()
    const stationKey = draft.stations[1].key

    expect(fieldsChangedAtStation(draft, stationKey, ['note'])).toEqual([
      rowField(stationKey, 'note'),
    ])
  })
})

describe('fieldsRemovedWith', () => {
  it.each([
    [0, 0, 0],
    [1, 1, 0],
    [2, 2, 1],
  ])(
    'names the fields of station %d and of shot %d removed with it',
    (index, station, shot) => {
      const draft = savedDraft()
      const stationKey = draft.stations[station].key
      const shotKey = draft.shots[shot].key

      expect(fieldsRemovedWith(draft, index)).toEqual([
        rowField(stationKey, 'depth'),
        rowField(stationKey, 'note'),
        rowField(shotKey, 'distance'),
        rowField(shotKey, 'azimuth'),
        rowField(shotKey, 'note'),
      ])
    },
  )
})

// Which text is a number is in segmentDraft.test.ts.
describe('unreadableEntries', () => {
  // The same text typed as a depth, a distance and an azimuth.
  function typed(text: string) {
    const draft = savedDraft()
    draft.stations[0].depth = text
    draft.shots[0].distance = text
    draft.shots[0].azimuth = text
    return draft
  }

  it.each([['12.5'], ['']])('has no message for %j', (text) => {
    expect(unreadableEntries(typed(text), false)).toBeNull()
  })

  // A blank survey date is sent as none. The field's value is blank for a partly typed date too, and only whether
  // the field reports it incomplete tells them apart.
  it.each([
    ['a whole date', '2026-11-21', false, null],
    ['a blank date', '', false, null],
    [
      'a partly typed date',
      '',
      true,
      {
        fields: {
          surveyDate:
            'Survey date must have a day, month and year, or be left blank.',
        },
        general: [],
      },
    ],
  ])('for %s, says %j', (_case, surveyDate, incomplete, messages) => {
    const draft = { ...typed('12.5'), surveyDate }

    expect(unreadableEntries(draft, incomplete)).toEqual(messages)
  })

  it('says a reading is not a number, for each kind of reading', () => {
    const draft = typed('N')
    const station = draft.stations[0].key
    const shot = draft.shots[0].key

    expect(unreadableEntries(draft, false)).toEqual({
      fields: {
        [rowField(station, 'depth')]: 'Depth must be a number, such as 12.5.',
        [rowField(shot, 'distance')]:
          'Distance must be a number, such as 12.5.',
        [rowField(shot, 'azimuth')]: 'Azimuth must be a number, such as 12.5.',
      },
      general: [],
    })
  })
})

describe('counts', () => {
  it.each([
    [0, "This segment couldn't be saved."],
    [1, "This segment couldn't be saved. 1 field needs fixing."],
    [2, "This segment couldn't be saved. 2 fields need fixing."],
    [12, "This segment couldn't be saved. 12 fields need fixing."],
  ])('heads the messages for %d fields with %j', (count, text) => {
    const fields = Object.fromEntries(
      Array.from({ length: count }, (_, index) => [`field${index}`, 'Wrong.']),
    )
    expect(rejectionSummary({ fields, general: ['Too few stations.'] })).toBe(
      text,
    )
  })

  it.each([
    [1, '1 shot needs checking.'],
    [2, '2 shots need checking.'],
    [12, '12 shots need checking.'],
  ])('says %d as %j', (count, text) => {
    expect(shotsToCheck(count)).toBe(text)
  })
})
