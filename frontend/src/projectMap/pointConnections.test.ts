import { describe, expect, it } from 'vitest'
import { pointLabel } from './connectedPoints'
import { mapSegment, mapStation } from './fixtures'
import { pointConnections } from './pointConnections'

// Segment 3's station has the lowest id, so a connection to it, stored lower station id first as the API stores it,
// names it first, though its segment number is the highest.
const one = mapSegment(10, 1, [mapStation(100, 0, 0), mapStation(101, 0, 0)])
const two = mapSegment(20, 2, [mapStation(200, 0, 0), mapStation(201, 0, 0)])
const three = mapSegment(30, 3, [mapStation(50, 0, 0)])

// The point where 1.1, 2.0 and 3.0 meet, lower segment number first.
const threeWay = {
  stations: [
    { segment: one, station: 1 },
    { segment: two, station: 0 },
    { segment: three, station: 0 },
  ],
}

function connection(id: number, stationId: number, otherStationId: number) {
  return { id, stationId, otherStationId }
}

describe('pointConnections', () => {
  it.each([
    {
      case: 'one connection, the nearer station first',
      point: { stations: threeWay.stations.slice(0, 2) },
      connections: [connection(1, 101, 200)],
      expected: [['2.0', 1]],
    },
    {
      case: 'one connection, the further station first',
      point: { stations: threeWay.stations.slice(0, 2) },
      connections: [connection(1, 200, 101)],
      expected: [['2.0', 1]],
    },
    {
      case: 'a star from the lowest-numbered station, 1.1–2.0 and 1.1–3.0',
      point: threeWay,
      connections: [connection(2, 50, 101), connection(1, 101, 200)],
      expected: [
        ['2.0', 1],
        ['3.0', 2],
      ],
    },
    {
      case: 'a chain, 1.1–2.0–3.0',
      point: threeWay,
      connections: [connection(1, 101, 200), connection(2, 50, 200)],
      expected: [
        ['2.0', 1],
        ['3.0', 2],
      ],
    },
    {
      case: 'the lowest-numbered station in the middle, 2.0–1.1 and 1.1–3.0',
      point: threeWay,
      connections: [connection(1, 200, 101), connection(2, 50, 101)],
      expected: [
        ['2.0', 1],
        ['3.0', 2],
      ],
    },
    {
      case: 'a star from a station that is not the lowest-numbered, 2.0–1.1 and 2.0–3.0',
      point: threeWay,
      connections: [connection(2, 50, 200), connection(1, 101, 200)],
      expected: [
        ['2.0', 1],
        ['3.0', 2],
      ],
    },
    {
      case: 'a station with no connection, though others have',
      point: { stations: [{ segment: one, station: 0 }] },
      connections: [connection(1, 101, 200)],
      expected: [],
    },
  ])(
    'names each by the station it connects to the point, for $case',
    ({ point, connections, expected }) => {
      expect(
        pointConnections(point, connections).map(({ connectionId, to }) => [
          pointLabel({ stations: [to] }),
          connectionId,
        ]),
      ).toEqual(expected)
    },
  )
})
