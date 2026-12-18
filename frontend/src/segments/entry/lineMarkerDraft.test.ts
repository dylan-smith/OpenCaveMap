import { describe, expect, it } from 'vitest'
import {
  addLineMarker,
  changeLineMarker,
  draftLineMarkers,
  findLineMarker,
  lineMarkersToSend,
  moveLineMarker,
  newLineMarker,
  removeLineMarker,
  toDraftLineMarkers,
} from './lineMarkerDraft'
import type { Draft } from './segmentDraft'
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
      { id: 101, depth: 3, note: null, openWater: false },
      { id: 102, depth: 12, note: null, openWater: false },
      { id: 103, depth: 7, note: null, openWater: false },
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
            type: 'arrow',
            direction: 'towardsTo',
            color: 'white',
            note: null,
          },
        ],
      },
    ],
  })
}

describe('newLineMarker', () => {
  it.each([
    [
      'an arrow, pointing towards the station its shot runs from',
      'arrow',
      'towardsFrom',
    ],
    ['a cookie, pointing neither way', 'cookie', null],
    ['a REM, pointing neither way', 'rem', null],
  ] as const)('starts %s, red with no note', (_, type, direction) => {
    expect(newLineMarker(type, 0.3)).toMatchObject({
      id: null,
      position: 0.3,
      type,
      direction,
      color: 'red',
      note: '',
    })
  })
})

describe('lineMarkersToSend', () => {
  it('sends each line marker with its type, and no direction for one that points neither way', () => {
    expect(
      lineMarkersToSend([
        newLineMarker('arrow', 0.25),
        newLineMarker('cookie', 0.5),
      ]),
    ).toEqual([
      {
        id: null,
        position: 0.25,
        type: 'arrow',
        direction: 'towardsFrom',
        color: 'red',
        note: '',
      },
      {
        id: null,
        position: 0.5,
        type: 'cookie',
        direction: null,
        color: 'red',
        note: '',
      },
    ])
  })
})

describe('toDraftLineMarkers', () => {
  it('gives each line marker a key of its own, and a missing note as blank', () => {
    const [first, second] = toDraftLineMarkers([
      {
        id: 1,
        position: 0,
        type: 'arrow',
        direction: 'towardsTo',
        color: 'red',
        note: null,
      },
      {
        id: 2,
        position: 1,
        type: 'cookie',
        direction: null,
        color: 'red',
        note: 'A',
      },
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
  ])('adds the line marker to %s only', (_, index, colors) => {
    const from = draft()

    const added = addLineMarker(
      from,
      from.shots[index].key,
      newLineMarker('arrow', 0.25),
    )

    expect(
      added.shots.map((shot) => shot.lineMarkers.map(({ color }) => color)),
    ).toEqual(colors)
  })

  it('leaves the draft as it was for a shot that has gone from it', () => {
    const from = draft()

    expect(
      addLineMarker(from, 'row-removed', newLineMarker('arrow', 0.25)),
    ).toBe(from)
  })
})

describe('draftLineMarkers', () => {
  it("gives the segment map each line marker with its shot's position along the segment", () => {
    const from = draft()
    const arrow = newLineMarker('arrow', 0.25)
    const added = addLineMarker(from, from.shots[0].key, arrow)

    expect(draftLineMarkers(added)).toEqual([
      {
        key: arrow.key,
        shot: 0,
        position: 0.25,
        type: 'arrow',
        direction: 'towardsFrom',
        color: 'red',
      },
      {
        key: from.shots[1].lineMarkers[0].key,
        shot: 1,
        position: 0.5,
        type: 'arrow',
        direction: 'towardsTo',
        color: 'white',
      },
    ])
  })
})

// Each shot's line markers, by color, direction and note.
const lineMarkerSummaries = (changed: Draft) =>
  changed.shots.map((shot) =>
    shot.lineMarkers.map(({ color, direction, note }) =>
      `${color} ${direction} ${note}`.trim(),
    ),
  )

// The draft with a red arrow added to shot 3.2, after its white one, and the white one's key.
function twoArrows() {
  const from = draft()
  return {
    from: addLineMarker(from, from.shots[1].key, newLineMarker('arrow', 0.5)),
    white: from.shots[1].lineMarkers[0].key,
  }
}

describe('findLineMarker', () => {
  it('finds a line marker with its shot’s position along the segment, and nothing for one that has gone', () => {
    const { from, white } = twoArrows()

    expect(findLineMarker(from, white)).toEqual({
      shot: 1,
      lineMarker: from.shots[1].lineMarkers[0],
    })
    expect(findLineMarker(from, 'line-marker-removed')).toBeNull()
  })
})

describe('changeLineMarker', () => {
  it.each([
    [
      'its direction, keeping its place on its shot',
      { direction: 'towardsFrom' as const },
      ['white towardsFrom', 'red towardsFrom'],
    ],
    [
      'its color',
      { color: 'blue' as const },
      ['blue towardsTo', 'red towardsFrom'],
    ],
    [
      'its note',
      { note: 'Exit 200m' },
      ['white towardsTo Exit 200m', 'red towardsFrom'],
    ],
  ])('changes %s', (_, changes, expected) => {
    const { from, white } = twoArrows()

    expect(lineMarkerSummaries(changeLineMarker(from, white, changes))).toEqual(
      [[], expected],
    )
  })

  it.each([
    ['a change to what it already is', { color: 'white' as const }],
    ['a change to no field', {}],
  ])('leaves the draft as it was for %s', (_, changes) => {
    const { from, white } = twoArrows()

    expect(changeLineMarker(from, white, changes)).toBe(from)
  })

  it('leaves the draft as it was for a line marker that has gone', () => {
    const { from } = twoArrows()

    expect(
      changeLineMarker(from, 'line-marker-removed', { color: 'red' }),
    ).toBe(from)
  })
})

describe('removeLineMarker', () => {
  it('removes the line marker, keeping the others on its shot', () => {
    const { from, white } = twoArrows()

    expect(lineMarkerSummaries(removeLineMarker(from, white))).toEqual([
      [],
      ['red towardsFrom'],
    ])
  })

  it('leaves the draft as it was for a line marker that has gone', () => {
    const { from } = twoArrows()

    expect(removeLineMarker(from, 'line-marker-removed')).toBe(from)
  })
})

// Each shot's line markers, by color, id and position.
const places = (moved: Draft) =>
  moved.shots.map((shot) =>
    shot.lineMarkers.map(
      ({ color, id, position }) => `${color} ${id} ${position}`,
    ),
  )

// The draft of twoArrows with a red arrow a tenth along shot 3.1 as well.
function threeArrows() {
  const { from, white } = twoArrows()
  return {
    from: addLineMarker(from, from.shots[0].key, newLineMarker('arrow', 0.1)),
    white,
  }
}

describe('moveLineMarker', () => {
  // Where the white arrow is in threeArrows, where a drag takes it from: first on shot 3.2, halfway along it.
  const start = { shot: 1, position: 0.5, order: 0 }

  it.each([
    [
      'along its shot, keeping its place among the others there',
      [{ shot: 1, position: 0.8 }],
      [['red null 0.1'], ['white 301 0.8', 'red null 0.5']],
    ],
    [
      'to the station its shot runs to',
      [{ shot: 1, position: 1 }],
      [['red null 0.1'], ['white 301 1', 'red null 0.5']],
    ],
    [
      'onto another shot, with its id, after the arrow already there',
      [{ shot: 0, position: 0.25 }],
      [['red null 0.1', 'white 301 0.25'], ['red null 0.5']],
    ],
    [
      'back onto the shot it was taken from, in its place there',
      [
        { shot: 0, position: 0.25 },
        { shot: 1, position: 0.3 },
      ],
      [['red null 0.1'], ['white 301 0.3', 'red null 0.5']],
    ],
  ])('moves it %s', (_, drops, expected) => {
    const { from, white } = threeArrows()

    const moved = drops.reduce(
      (draft, drop) => moveLineMarker(draft, white, drop, start),
      from,
    )

    expect(places(moved)).toEqual(expected)
  })

  it.each([
    ['along its shot', { shot: 1, position: 0.8 }],
    ['onto another shot', { shot: 0, position: 0.25 }],
  ])(
    'leaves the draft equal to what it was once dragged %s and back to where it started',
    (_, away) => {
      const { from, white } = threeArrows()

      const moved = moveLineMarker(from, white, away, start)

      expect(moveLineMarker(moved, white, start, start)).toEqual(from)
    },
  )

  it.each([
    ['a move to where it already is', 'white', { shot: 1, position: 0.5 }],
    ['a line marker that has gone', 'gone', { shot: 0, position: 0.5 }],
    ['a shot the draft doesn’t have', 'white', { shot: 2, position: 0.5 }],
  ])('leaves the draft as it was for %s', (_, which, drop) => {
    const { from, white } = threeArrows()
    const key = which === 'white' ? white : 'line-marker-removed'

    expect(moveLineMarker(from, key, drop, start)).toBe(from)
  })
})
