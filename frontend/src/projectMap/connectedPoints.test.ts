import { describe, expect, it } from 'vitest'
import {
  connectedPoints,
  pointLabel,
  stationId,
  stationPoints,
} from './connectedPoints'
import { mapSegment, mapStation } from './fixtures'

// Segments 1, 2 and 3, each with three stations, whose ids are 100 times the number plus the station's position.
const segments = [1, 2, 3].map((number) =>
  mapSegment(
    number * 10,
    number,
    [0, 1, 2].map((station) => mapStation(number * 100 + station, 0, 0)),
  ),
)

// The connections as [stationId, otherStationId] pairs.
function points(...pairs: [number, number][]) {
  return connectedPoints(
    segments,
    pairs.map(([stationId, otherStationId], index) => ({
      id: index + 1,
      stationId,
      otherStationId,
    })),
  )
}

describe('connectedPoints', () => {
  it.each([
    { case: 'no connections', pairs: [], expected: [] },
    {
      case: 'one connection, lower segment number first, whichever way round',
      pairs: [[201, 101]] as [number, number][],
      expected: ['1.1 / 2.1'],
    },
    {
      case: 'three stations at one point',
      pairs: [
        [101, 200],
        [302, 101],
      ] as [number, number][],
      expected: ['1.1 / 2.0 / 3.2'],
    },
    {
      case: 'a third station connected through the second',
      pairs: [
        [101, 200],
        [200, 302],
      ] as [number, number][],
      expected: ['1.1 / 2.0 / 3.2'],
    },
    {
      case: 'two points apart',
      pairs: [
        [101, 200],
        [202, 300],
      ] as [number, number][],
      expected: ['1.1 / 2.0', '2.2 / 3.0'],
    },
    {
      case: 'a connection to a station that isn’t drawn, ignored',
      pairs: [[101, 999]] as [number, number][],
      expected: [],
    },
  ])('labels the connected points of $case', ({ pairs, expected }) => {
    expect(points(...pairs).connected.map(pointLabel)).toEqual(expected)
  })

  it.each([
    {
      case: 'no connections, each station its own point',
      pairs: [] as [number, number][],
      dimmed: [],
      expected: [
        [100, '1.0', false],
        [101, '1.1', false],
        [102, '1.2', false],
        [200, '2.0', false],
        [201, '2.1', false],
        [202, '2.2', false],
        [300, '3.0', false],
        [301, '3.1', false],
        [302, '3.2', false],
      ],
    },
    {
      case: 'a connected point, once, by its lower segment’s station, dimmed with that segment',
      pairs: [[200, 101]] as [number, number][],
      dimmed: [10],
      expected: [
        [100, '1.0', true],
        [101, '1.1 / 2.0', true],
        [102, '1.2', true],
        [201, '2.1', false],
        [202, '2.2', false],
        [300, '3.0', false],
        [301, '3.1', false],
        [302, '3.2', false],
      ],
    },
    {
      case: 'a connected point not dimmed with the higher segment',
      pairs: [[200, 101]] as [number, number][],
      dimmed: [20, 30],
      expected: [
        [100, '1.0', false],
        [101, '1.1 / 2.0', false],
        [102, '1.2', false],
        [201, '2.1', true],
        [202, '2.2', true],
        [300, '3.0', true],
        [301, '3.1', true],
        [302, '3.2', true],
      ],
    },
  ])('lists every point once with $case', ({ pairs, dimmed, expected }) => {
    const listed = stationPoints(
      segments,
      points(...pairs).pointOf,
      new Set(dimmed),
    )

    expect(
      listed.map(({ key, label, dimmed }) => [key, label, dimmed]),
    ).toEqual(expected)
    expect(listed.every(({ key, station }) => stationId(station) === key)).toBe(
      true,
    )
  })

  it('gives the point a station is at, which is its own when it has no connection', () => {
    const { pointOf } = points([101, 200])

    expect(pointLabel(pointOf({ segment: segments[1], station: 0 }))).toBe(
      '1.1 / 2.0',
    )
    expect(pointLabel(pointOf({ segment: segments[2], station: 1 }))).toBe(
      '3.1',
    )
  })
})
