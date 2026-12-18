import { describe, expect, it } from 'vitest'
import type { Segment } from '../api'
import { toDraft, toRequest } from './segmentDraft'
import type { Draft } from './segmentDraft'
import { draftUnsurveyedLines, moveUnsurveyedLine } from './unsurveyedLineDraft'

// Three stations and the two shots between them, in feet. Shot 3.2 has two unsurveyed lines, the first with a note.
const segment: Segment = {
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
  note: null,
  unitSystem: 'imperial',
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
      type: 'permanent',
      note: null,
      lineMarkers: [],
      unsurveyedLines: [],
    },
    {
      id: 202,
      distance: 8,
      azimuth: 350,
      type: 'permanent',
      note: null,
      lineMarkers: [],
      unsurveyedLines: [
        {
          id: 401,
          position: 0.123456789,
          offsetDistance: 9.876543211,
          offsetDirection: 360,
          direction: 12.5,
          note: 'Red line',
        },
        {
          id: 402,
          position: 1,
          offsetDistance: 0,
          offsetDirection: 0,
          direction: 270,
          note: null,
        },
      ],
    },
  ],
}

describe('unsurveyed lines in the draft', () => {
  it("sends back each shot's unsurveyed lines unchanged, unrounded and in the unit system they came in, with a missing note as blank", () => {
    expect(
      toRequest(toDraft(segment)).shots.map((shot) => shot.unsurveyedLines),
    ).toEqual([
      [],
      [
        {
          id: 401,
          position: 0.123456789,
          offsetDistance: 9.876543211,
          offsetDirection: 360,
          direction: 12.5,
          note: 'Red line',
        },
        {
          id: 402,
          position: 1,
          offsetDistance: 0,
          offsetDirection: 0,
          direction: 270,
          note: '',
        },
      ],
    ])
  })

  it("gives the segment map each unsurveyed line with its shot's position along the segment", () => {
    const draft = toDraft(segment)
    const [first, second] = draft.shots[1].unsurveyedLines

    expect(first.key).not.toBe(second.key)
    expect(draftUnsurveyedLines(draft)).toEqual([
      {
        key: first.key,
        shot: 1,
        position: 0.123456789,
        offsetDistance: 9.876543211,
        offsetDirection: 360,
        direction: 12.5,
      },
      {
        key: second.key,
        shot: 1,
        position: 1,
        offsetDistance: 0,
        offsetDirection: 0,
        direction: 270,
      },
    ])
  })
})

// Each shot's unsurveyed lines, by id, position and direction.
const places = (moved: Draft) =>
  moved.shots.map((shot) =>
    shot.unsurveyedLines.map(
      ({ id, position, direction }) => `${id} ${position} ${direction}`,
    ),
  )

describe('moveUnsurveyedLine', () => {
  // Where the first unsurveyed line off shot 3.2 is, where a drag takes it from.
  const from = {
    shot: 1,
    position: 0.123456789,
    offsetDistance: 9.876543211,
    offsetDirection: 360,
    direction: 12.5,
    order: 0,
  }

  function first() {
    const draft = toDraft(segment)
    return { draft, key: draft.shots[1].unsurveyedLines[0].key }
  }

  it.each([
    [
      're-aims it, keeping its place among the others off its shot',
      [{ ...from, direction: 90 }],
      [[], ['401 0.123456789 90', '402 1 270']],
    ],
    [
      'moves it along its shot, keeping its place among the others there',
      [{ ...from, position: 0.9 }],
      [[], ['401 0.9 12.5', '402 1 270']],
    ],
    [
      'moves it onto another shot, with its id, keeping its direction',
      [{ ...from, shot: 0, position: 0.5 }],
      [['401 0.5 12.5'], ['402 1 270']],
    ],
    [
      'moves it back onto the shot it was taken from, in its place there',
      [
        { ...from, shot: 0, position: 0.5 },
        { ...from, position: 0.3 },
      ],
      [[], ['401 0.3 12.5', '402 1 270']],
    ],
  ])('%s', (_, moves, expected) => {
    const { draft, key } = first()

    const moved = moves.reduce(
      (changed, to) => moveUnsurveyedLine(changed, key, to, from),
      draft,
    )

    expect(places(moved)).toEqual(expected)
  })

  it('keeps its note and how far off it is when moved onto another shot', () => {
    const { draft, key } = first()

    const moved = moveUnsurveyedLine(
      draft,
      key,
      { ...from, shot: 0, offsetDistance: 2, offsetDirection: 45 },
      from,
    )

    expect(moved.shots[0].unsurveyedLines).toMatchObject([
      { id: 401, offsetDistance: 2, offsetDirection: 45, note: 'Red line' },
    ])
  })

  it.each([
    ['along its shot', { ...from, position: 0.8 }],
    ['onto another shot', { ...from, shot: 0 }],
  ])(
    'leaves the draft equal to what it was once moved %s and back to where it was',
    (_, away) => {
      const { draft, key } = first()

      const moved = moveUnsurveyedLine(draft, key, away, from)

      expect(moveUnsurveyedLine(moved, key, from, from)).toEqual(draft)
    },
  )

  it.each([
    ['a move to where it already is', true, from],
    ['an unsurveyed line that has gone', false, from],
    ['a shot the draft doesn’t have', true, { ...from, shot: 2 }],
  ])('leaves the draft as it was for %s', (_, there, to) => {
    const { draft, key } = first()

    expect(
      moveUnsurveyedLine(draft, there ? key : 'unsurveyed-line-gone', to, from),
    ).toBe(draft)
  })
})
