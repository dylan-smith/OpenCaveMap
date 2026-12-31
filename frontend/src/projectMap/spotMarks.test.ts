import { describe, expect, it } from 'vitest'
import { connectedSpots } from './connectedSpots'
import { mapSegment, mapStation } from './fixtures'
import { spotMarks, spotStationLabels } from './spotMarks'

// Station 1.1 is an end of line, station 2.0 a T in open water, and the two are connected, so both have the combined
// marks of a T in open water. Stations 1.0 and 2.1 have no connection, and 2.1 is a T.
const combinedMarks = { openWater: true, stationType: 't' as const }
const one = mapSegment(10, 1, [
  mapStation(101, 0, 0),
  { ...mapStation(102, 10, 0, { stationType: 'endOfLine' }), combinedMarks },
])
const two = mapSegment(20, 2, [
  mapStation(201, 10, 0, combinedMarks),
  mapStation(202, 20, 0, { stationType: 't' }),
])
const { spotOf } = connectedSpots(
  [one, two],
  [{ id: 1, stationId: 102, otherStationId: 201 }],
)
const points = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
]

describe('spotMarks', () => {
  it.each([
    {
      case: 'an unconnected station with its own marks',
      segment: two,
      station: 1,
      expected: { openWater: false, stationType: 't', elsewhere: false },
      label: true,
    },
    {
      case: 'a connected point with its combined marks, on its lowest-numbered segment',
      segment: one,
      station: 1,
      expected: { openWater: true, stationType: 't', elsewhere: false },
      label: true,
    },
    {
      case: 'nothing for a connected point another segment draws',
      segment: two,
      station: 0,
      expected: { openWater: true, stationType: 't', elsewhere: true },
      label: false,
    },
  ])('draws $case', ({ segment, station, expected, label }) => {
    const marks = spotMarks(segment, spotOf)
    const { openWater, stationType } = marks.readings.stations[station]

    expect({
      openWater,
      stationType,
      elsewhere: marks.drawnElsewhere.has(station),
    }).toEqual(expected)
    expect(
      spotStationLabels(points, marks, null).some(
        (placed) => placed.station === station,
      ),
    ).toBe(label)
  })
})
