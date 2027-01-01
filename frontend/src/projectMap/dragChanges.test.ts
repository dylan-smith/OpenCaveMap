import { describe, expect, it } from 'vitest'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import { lineMarkerChanges, unsurveyedLineChanges } from './dragChanges'
import { projectMap } from './fixtures'

// Segment 1, whose shots 1000 and 1001 are at places 0 and 1, and segment 3, whose shot 1200 is at place 3.
const laidOut = projectMap().groups.flatMap(({ segments }) =>
  segments.map((segment) => ({
    segment,
    positions: segment.stations.map(() => ({ x: 0, y: 0 })),
  })),
)

describe('lineMarkerChanges', () => {
  it.each<
    [
      string,
      { shot: number; position: number },
      ReturnType<typeof lineMarkerChanges>,
    ]
  >([
    ['nothing where the drag took it from', { shot: 0, position: 0.5 }, null],
    [
      'its place along the same shot',
      { shot: 0, position: 0.25 },
      { shotId: 1000, position: 0.25 },
    ],
    [
      'its shot, at the same position along another',
      { shot: 1, position: 0.5 },
      { shotId: 1001, position: 0.5 },
    ],
    [
      'its shot, to one of another segment',
      { shot: 3, position: 0.25 },
      { shotId: 1200, position: 0.25 },
    ],
    [
      'nothing at a segment’s last station, which starts no shot',
      { shot: 2, position: 0.25 },
      null,
    ],
    ['nothing on a shot no longer there', { shot: 5, position: 0.25 }, null],
  ])('changes %s', (_, drop, expected) => {
    expect(
      lineMarkerChanges(laidOut, drop, { shot: 0, position: 0.5 }),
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
      'its place alone, moved off another segment’s shot',
      { shot: 3, position: 0.25 },
      {
        shotId: 1200,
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
    ['nothing off a shot no longer there', { shot: 5 }, null],
  ])('changes %s', (_, moved, expected) => {
    expect(
      unsurveyedLineChanges(laidOut, { ...line, ...moved }, { line }),
    ).toEqual(expected)
  })
})
