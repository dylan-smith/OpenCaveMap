import { describe, expect, it } from 'vitest'
import type { PlacedUnsurveyedLine } from '../segments/map/placingSteps'
import { projectMap } from './fixtures'
import { unsurveyedLineChanges } from './unsurveyedLineDragging'

// Segment 1, whose shots are 1000 and 1001, and where a drag took its unsurveyed line.
const [segment] = projectMap().groups[0].segments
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
