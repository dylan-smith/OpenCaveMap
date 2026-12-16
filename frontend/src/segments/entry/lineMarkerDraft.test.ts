import { describe, expect, it } from 'vitest'
import {
  addLineMarker,
  draftLineMarkers,
  newArrow,
  toDraftLineMarkers,
} from './lineMarkerDraft'
import { toDraft } from './segmentDraft'

// Three stations and the two shots between them. Shot 3.2 has a white arrow.
function draft() {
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
        type: 'jump',
        note: null,
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8,
        azimuth: 350,
        type: 'permanent',
        note: null,
        lineMarkers: [
          {
            id: 301,
            position: 0.5,
            direction: 'towardsTo',
            colour: 'white',
            note: null,
          },
        ],
      },
    ],
  })
}

describe('newArrow', () => {
  it('starts red, pointing towards the station its shot runs from, with no note', () => {
    expect(newArrow(0.3)).toMatchObject({
      id: null,
      position: 0.3,
      direction: 'towardsFrom',
      colour: 'red',
      note: '',
    })
  })
})

describe('toDraftLineMarkers', () => {
  it('gives each line marker a key of its own, and a missing note as blank', () => {
    const [first, second] = toDraftLineMarkers([
      { id: 1, position: 0, direction: 'towardsTo', colour: 'red', note: null },
      { id: 2, position: 1, direction: 'towardsTo', colour: 'red', note: 'A' },
    ])

    expect(first.key).not.toBe(second.key)
    expect([first.note, second.note]).toEqual(['', 'A'])
  })
})

describe('addLineMarker', () => {
  it.each([
    ['shot 3.1', 0, [['red'], ['white']]],
    [
      'shot 3.2, after its arrow, so it is drawn over it',
      1,
      [[], ['white', 'red']],
    ],
  ])('adds the line marker to %s only', (_, index, colours) => {
    const from = draft()

    const added = addLineMarker(from, from.shots[index].key, newArrow(0.25))

    expect(
      added.shots.map((shot) => shot.lineMarkers.map(({ colour }) => colour)),
    ).toEqual(colours)
  })

  it('leaves the draft as it was for a shot that has gone from it', () => {
    const from = draft()

    expect(addLineMarker(from, 'row-removed', newArrow(0.25))).toBe(from)
  })
})

describe('draftLineMarkers', () => {
  it("gives the segment map each line marker with its shot's position along the segment", () => {
    const from = draft()
    const added = addLineMarker(from, from.shots[0].key, newArrow(0.25))

    expect(draftLineMarkers(added)).toEqual([
      { shot: 0, position: 0.25, direction: 'towardsFrom', colour: 'red' },
      { shot: 1, position: 0.5, direction: 'towardsTo', colour: 'white' },
    ])
  })
})
