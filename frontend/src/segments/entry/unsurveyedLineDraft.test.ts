import { describe, expect, it } from 'vitest'
import type { Segment } from '../api'
import { toDraft, toRequest } from './segmentDraft'
import { draftUnsurveyedLines } from './unsurveyedLineDraft'

// Three stations and the two shots between them, in feet. Shot 3.2 has two unsurveyed lines, the first with a note.
const segment: Segment = {
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
  note: null,
  unitSystem: 'imperial',
  stations: [
    { id: 101, depth: 3, note: null, openWater: false, endOfLine: false },
    { id: 102, depth: 12, note: null, openWater: false, endOfLine: false },
    { id: 103, depth: 7, note: null, openWater: false, endOfLine: false },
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
