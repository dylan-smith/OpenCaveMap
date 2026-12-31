import { describe, expect, it } from 'vitest'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import {
  lineMarkerChanges,
  lineMarkerSpot,
  unsurveyedLineChanges,
} from './dragChanges'
import { projectMap } from './fixtures'

// Segment 1, whose shots are 1000 and 1001.
const [segment] = projectMap().groups[0].segments

describe('lineMarkerSpot', () => {
  // Segment 1's stations are drawn first, at places 0 to 2, and segment 3's next, at 3 and 4.
  const laidOut = projectMap().groups.flatMap(({ segments }) =>
    segments.map((item) => ({
      segment: item,
      positions: item.stations.map(() => ({ x: 0, y: 0 })),
    })),
  )

  it.each([
    ['a shot of the first segment', 1, { shotId: 1001, position: 0.25 }],
    ['a shot of another segment', 3, { shotId: 1200, position: 0.25 }],
    ['no shot, from a segment’s last station', 2, null],
    ['no shot, past the last segment', 5, null],
  ])('is on %s', (_, shot, expected) => {
    expect(lineMarkerSpot(laidOut, { shot, position: 0.25 })).toEqual(expected)
  })
})

describe('lineMarkerChanges', () => {
  it.each([
    [
      'nothing where the drag took it from',
      { shotId: 1000, position: 0.5 },
      null,
    ],
    [
      'its place along the same shot',
      { shotId: 1000, position: 0.25 },
      { shotId: 1000, position: 0.25 },
    ],
    [
      'its shot, at the same position along another segment’s',
      { shotId: 1200, position: 0.5 },
      { shotId: 1200, position: 0.5 },
    ],
    ['nothing on no shot', null, null],
  ])('changes %s', (_, to, expected) => {
    expect(
      lineMarkerChanges(segment, to, { shotId: 1000, position: 0.5 }),
    ).toEqual(expected)
  })
})

// Where a drag took an unsurveyed line.
const line: PlacedUnsurveyedLine = {
  shot: 0,
  position: 0.5,
  offsetDistance: 2,
  offsetDirection: 90,
  direction: 45,
}

describe('unsurveyedLineChanges', () => {
  it.each<
    [
      string,
      Partial<PlacedUnsurveyedLine>,
      ReturnType<typeof unsurveyedLineChanges>,
    ]
  >([
    ['nothing where the drag took it from', {}, null],
    ['its direction alone, re-aimed', { direction: 0 }, { direction: 0 }],
    [
      'its place alone, moved off another shot',
      { shot: 1, position: 0.25 },
      {
        shotId: 1001,
        position: 0.25,
        offsetDistance: 2,
        offsetDirection: 90,
      },
    ],
    [
      'its place, moved only to the other side of the same point',
      { offsetDirection: 270 },
      {
        shotId: 1000,
        position: 0.5,
        offsetDistance: 2,
        offsetDirection: 270,
      },
    ],
    ['nothing off a shot the segment no longer has', { shot: 2 }, null],
  ])('changes %s', (_, moved, expected) => {
    expect(
      unsurveyedLineChanges(segment, { ...line, ...moved }, { line }),
    ).toEqual(expected)
  })
})
