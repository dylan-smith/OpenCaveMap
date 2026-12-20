import { describe, expect, it } from 'vitest'
import {
  connectedSpots,
  spotLabel,
  stationId,
  stationSpots,
} from './connectedSpots'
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
function spots(...pairs: [number, number][]) {
  return connectedSpots(
    segments,
    pairs.map(([stationId, otherStationId], index) => ({
      id: index + 1,
      stationId,
      otherStationId,
    })),
  )
}

describe('connectedSpots', () => {
  it.each([
    { case: 'no connections', pairs: [], expected: [] },
    {
      case: 'one connection, lower segment number first, whichever way round',
      pairs: [[201, 101]] as [number, number][],
      expected: ['1.1 / 2.1'],
    },
    {
      case: 'three stations at one spot',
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
      case: 'two spots apart',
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
  ])('labels the connected spots of $case', ({ pairs, expected }) => {
    expect(spots(...pairs).connected.map(spotLabel)).toEqual(expected)
  })

  it.each([
    {
      case: 'no connections, each station its own spot',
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
      case: 'a connected spot, once, by its lower segment’s station, dimmed with that segment',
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
      case: 'a connected spot not dimmed with the higher segment',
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
  ])('lists every spot once with $case', ({ pairs, dimmed, expected }) => {
    const listed = stationSpots(
      segments,
      spots(...pairs).spotOf,
      new Set(dimmed),
    )

    expect(
      listed.map(({ key, label, dimmed }) => [key, label, dimmed]),
    ).toEqual(expected)
    expect(listed.every(({ key, station }) => stationId(station) === key)).toBe(
      true,
    )
  })

  it('gives the spot a station is at, which is its own when it has no connection', () => {
    const { spotOf } = spots([101, 200])

    expect(spotLabel(spotOf({ segment: segments[1], station: 0 }))).toBe(
      '1.1 / 2.0',
    )
    expect(spotLabel(spotOf({ segment: segments[2], station: 1 }))).toBe('3.1')
  })
})
