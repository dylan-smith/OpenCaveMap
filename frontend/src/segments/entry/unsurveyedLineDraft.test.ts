import { describe, expect, it } from 'vitest'
import type { Segment } from '../api'
import { toDraft, toRequest } from './segmentDraft'
import type { Draft } from './segmentDraft'
import {
  addUnsurveyedLine,
  changeUnsurveyedLineNote,
  draftUnsurveyedLines,
  moveUnsurveyedLine,
  removeUnsurveyedLine,
} from './unsurveyedLineDraft'

// Three stations and the two shots between them, in feet. Shot 3.2 has two unsurveyed lines, the first with a note.
const segment: Segment = {
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
  note: null,
  unitSystem: 'imperial',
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

  it('adds one placed on the segment map to its shot, after the others there, new and with no note', () => {
    const placed = {
      position: 0.5,
      offsetDistance: 3.25,
      offsetDirection: 80,
      direction: 45,
    }

    const draft = addUnsurveyedLine(toDraft(segment), { shot: 1, ...placed })

    expect(draft.shots[0].unsurveyedLines).toEqual([])
    expect(draft.shots[1].unsurveyedLines).toEqual([
      expect.objectContaining({ id: 401 }),
      expect.objectContaining({ id: 402 }),
      { ...placed, key: expect.any(String) as string, id: null, note: '' },
    ])
  })

  it('leaves the draft as it was for a shot it doesn’t have', () => {
    const draft = toDraft(segment)

    expect(
      addUnsurveyedLine(draft, {
        shot: 2,
        position: 0,
        offsetDistance: 0,
        offsetDirection: 0,
        direction: 0,
      }),
    ).toBe(draft)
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
  const was = {
    shot: 1,
    position: 0.123456789,
    offsetDistance: 9.876543211,
    offsetDirection: 360,
    direction: 12.5,
  }
  const from = { line: was, order: 0 }

  function first() {
    const draft = toDraft(segment)
    return { draft, key: draft.shots[1].unsurveyedLines[0].key }
  }

  it.each([
    [
      're-aims it, keeping its place among the others off its shot',
      [{ ...was, direction: 90 }],
      [[], ['401 0.123456789 90', '402 1 270']],
    ],
    [
      'moves it along its shot, keeping its place among the others there',
      [{ ...was, position: 0.9 }],
      [[], ['401 0.9 12.5', '402 1 270']],
    ],
    [
      'moves it onto another shot, with its id, keeping its direction',
      [{ ...was, shot: 0, position: 0.5 }],
      [['401 0.5 12.5'], ['402 1 270']],
    ],
    [
      'moves it back onto the shot it was taken from, in its place there',
      [
        { ...was, shot: 0, position: 0.5 },
        { ...was, position: 0.3 },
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
      { ...was, shot: 0, offsetDistance: 2, offsetDirection: 45 },
      from,
    )

    expect(moved.shots[0].unsurveyedLines).toMatchObject([
      { id: 401, offsetDistance: 2, offsetDirection: 45, note: 'Red line' },
    ])
  })

  it.each([
    ['along its shot', { ...was, position: 0.8 }],
    ['onto another shot', { ...was, shot: 0 }],
  ])(
    'leaves the draft equal to what it was once moved %s and back to where it was',
    (_, away) => {
      const { draft, key } = first()

      const moved = moveUnsurveyedLine(draft, key, away, from)

      expect(moveUnsurveyedLine(moved, key, was, from)).toEqual(draft)
    },
  )

  it.each([
    ['a move to where it already is', true, was],
    ['an unsurveyed line that has gone', false, was],
    ['a shot the draft doesn’t have', true, { ...was, shot: 2 }],
  ])('leaves the draft as it was for %s', (_, there, to) => {
    const { draft, key } = first()

    expect(
      moveUnsurveyedLine(draft, there ? key : 'unsurveyed-line-gone', to, from),
    ).toBe(draft)
  })
})

describe('noting and removing an unsurveyed line', () => {
  it('gives an unsurveyed line a note as typed, leaving the other lines as they were', () => {
    const draft = toDraft(segment)
    const [first, second] = draft.shots[1].unsurveyedLines

    const changed = changeUnsurveyedLineNote(draft, second.key, ' Tight ')

    expect(changed.shots[1].unsurveyedLines).toEqual([
      first,
      { ...second, note: ' Tight ' },
    ])
  })

  it('removes an unsurveyed line, leaving the others on its shot', () => {
    const draft = toDraft(segment)
    const [first, second] = draft.shots[1].unsurveyedLines

    expect(
      removeUnsurveyedLine(draft, first.key).shots[1].unsurveyedLines,
    ).toEqual([second])
  })

  it.each([
    [
      'the note it already has',
      (draft: Draft) =>
        changeUnsurveyedLineNote(
          draft,
          draft.shots[1].unsurveyedLines[0].key,
          'Red line',
        ),
    ],
    [
      'a note on a line that has gone',
      (draft: Draft) =>
        changeUnsurveyedLineNote(draft, 'unsurveyed-line-removed', 'Tight'),
    ],
    [
      'removing a line that has gone',
      (draft: Draft) => removeUnsurveyedLine(draft, 'unsurveyed-line-removed'),
    ],
  ])('leaves the draft as it was for %s', (_, change) => {
    const draft = toDraft(segment)
    expect(change(draft)).toBe(draft)
  })
})
