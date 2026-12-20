import { describe, expect, it } from 'vitest'
import type { MapPoint } from './connectedPoints'
import {
  chosenConnection,
  connectingGuideText,
  connectionRequest,
  dimmedSegments,
} from './connectingSteps'
import { mapSegment, mapStation } from './fixtures'

// Segments 1 to 4, with two stations each, whose ids are 100 times the number plus the station's position, in the
// groups {1, 2}, {3} and {4}.
const [one, two, three, four] = [1, 2, 3, 4].map((number) =>
  mapSegment(number * 10, number, [
    mapStation(number * 100, 0, 0),
    mapStation(number * 100 + 1, 0, 0),
  ]),
)
const groups = [
  { segments: [one, two] },
  { segments: [three] },
  { segments: [four] },
]

// The point of a station with no connection, and the point where station 1.1 and station 2.0 are connected.
const at = (segment: typeof one, station: number): MapPoint => ({
  stations: [{ segment, station }],
})
const connectedPoint: MapPoint = {
  stations: [
    { segment: one, station: 1 },
    { segment: two, station: 0 },
  ],
}

describe('connecting steps', () => {
  it.each([
    { case: 'nothing, while not connecting', from: null, expected: [] },
    {
      case: 'the segments of the first station’s group',
      from: at(two, 1),
      expected: [10, 20],
    },
    {
      case: 'the segments of a connected point’s group',
      from: connectedPoint,
      expected: [10, 20],
    },
    { case: 'a group of one', from: at(three, 0), expected: [30] },
  ])('dims $case', ({ from, expected }) => {
    expect([
      ...dimmedSegments(groups, from === null ? null : { from }),
    ]).toEqual(expected)
  })

  it.each([
    {
      case: 'a station in another group connects to the first point’s first station',
      to: at(three, 1),
      expected: { stationId: 101, otherStationId: 301 },
    },
    {
      case: 'a connected point in another group connects through its first station',
      to: connectedPoint,
      expected: { stationId: 400, otherStationId: 101 },
      from: at(four, 0),
    },
    {
      case: 'a station in the first point’s group connects nothing',
      to: at(two, 1),
      expected: null,
    },
  ])('$case', ({ to, expected, from = connectedPoint }) => {
    const chosen = chosenConnection(groups, { from }, to)
    expect(chosen && connectionRequest(chosen)).toEqual(expected)
  })

  it('asks for the station the first point connects to', () => {
    expect(connectingGuideText({ from: connectedPoint })).toBe(
      'Press the station that 1.1 / 2.0 connects to.',
    )
  })
})
