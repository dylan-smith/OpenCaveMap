import { describe, expect, it } from 'vitest'
import { mapSegment, mapStation } from './fixtures'
import type { LaidOutSegment } from './groupLayout'
import { joinedSegments, segmentPoints } from './joinedSegments'

// Segment n, with an id of its own, laid out with a station at each x given, all at y 0, in the order given.
function laidOut(number: number, ...xs: number[]): LaidOutSegment {
  return {
    segment: mapSegment(
      number * 10,
      number,
      xs.map((x, index) => mapStation(number * 100 + index, x, 0)),
    ),
    positions: xs.map((x) => ({ x, y: 0 })),
  }
}

// Segments 1, 2 and 3, with 3, 1 and 2 stations.
const segments = [laidOut(1, 0, 1, 2), laidOut(2, 10), laidOut(3, 20, 21)]

describe('joinedSegments', () => {
  it('starts each segment where the one before ends', () => {
    expect(joinedSegments(segments).starts).toEqual([0, 3, 4])
  })

  it.each([
    { index: 0, expected: { number: 1, station: 0 } },
    { index: 2, expected: { number: 1, station: 2 } },
    { index: 3, expected: { number: 2, station: 0 } },
    { index: 4, expected: { number: 3, station: 0 } },
    { index: 5, expected: { number: 3, station: 1 } },
    { index: -1, expected: null },
    { index: 6, expected: null },
    { index: 7, expected: null },
  ])('finds the station at $index as $expected', ({ index, expected }) => {
    const found = joinedSegments(segments).stationAt(index)
    expect(
      found && { number: found.segment.number, station: found.station },
    ).toEqual(expected)
  })

  it('gives each segment its own part of the drawn points', () => {
    const { starts } = joinedSegments(segments)
    const drawn = [0, 1, 2, 3, 4, 5].map((x) => ({ x, y: x }))

    expect(segmentPoints(drawn, segments, starts)).toEqual([
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ],
      [{ x: 3, y: 3 }],
      [
        { x: 4, y: 4 },
        { x: 5, y: 5 },
      ],
    ])
  })
})
