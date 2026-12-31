import { describe, expect, it } from 'vitest'
import { mapSegment, mapStation, projectMap } from './fixtures'
import { layOutGroups } from './groupLayout'
import type { LaidOutSegment } from './groupLayout'
import { wholeDrawing, segmentPoints } from './wholeDrawing'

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

describe('wholeDrawing', () => {
  it('starts each segment where the one before ends', () => {
    expect(wholeDrawing(segments).starts).toEqual([0, 3, 4])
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
    const found = wholeDrawing(segments).stationAt(index)
    expect(
      found && { number: found.segment.number, station: found.station },
    ).toEqual(expected)
  })

  // Segment 1, with three stations, an arrow on its second shot and an unsurveyed line off its first, then segment 3.
  it.each([
    { target: { station: 4 }, expected: [3, { station: 1 }] },
    { target: { shot: 1 }, expected: [1, { shot: 1 }] },
    { target: { shot: 3 }, expected: [3, { shot: 0 }] },
    {
      target: { lineMarker: 'line-marker-301' },
      expected: [1, { lineMarker: 'line-marker-301' }],
    },
    {
      target: { unsurveyedLine: 'unsurveyed-line-401' },
      expected: [1, { unsurveyedLine: 'unsurveyed-line-401' }],
    },
    { target: { lineMarker: 'line-marker-gone' }, expected: null },
  ])('finds $target on its own segment', ({ target, expected }) => {
    const found = wholeDrawing(layOutGroups(projectMap().groups)).targetAt(
      target,
    )
    expect(found && [found.segment.number, found.target]).toEqual(expected)
  })

  it.each([
    { case: 'a station', id: 30, stationOrShot: { station: 1 }, xs: [5] },
    {
      case: "a shot's two ends",
      id: 10,
      stationOrShot: { shot: 1 },
      xs: [1, 2],
    },
    {
      case: 'none for a segment not laid out',
      id: 40,
      stationOrShot: { station: 0 },
      xs: [],
    },
  ])('picks the points of $case', ({ id, stationOrShot, xs }) => {
    const points = [0, 1, 2, 3, 4, 5].map((x) => ({ x, y: 0 }))

    const picked = wholeDrawing(segments).stationOrShotPoints(
      points,
      id,
      stationOrShot,
    )

    expect(picked.map(({ x }) => x)).toEqual(xs)
  })

  it('gives each segment its own part of the drawn points', () => {
    const { starts } = wholeDrawing(segments)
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
