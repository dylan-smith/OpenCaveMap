import { describe, expect, it } from 'vitest'
import type { ProjectMapMarks } from './api'
import { mapSegment, mapStation } from './fixtures'
import { changedMarks, markSpot } from './spotMarksChange'

// Stations 1.1 and 2.0 are one spot, in open water by station 2.0's own mark, and station 2.1 is a T.
const openWater = { openWater: true, stationType: 'none' as const }
const one = mapSegment(10, 1, [
  mapStation(100, 0, 0),
  { ...mapStation(101, 0, 0), combinedMarks: openWater },
])
const two = mapSegment(20, 2, [
  mapStation(200, 0, 0, openWater),
  mapStation(201, 0, 0, { stationType: 't' }),
])
const map = {
  unitSystem: 'metric' as const,
  groups: [{ segments: [one, two] }],
  connections: [{ id: 1, stationId: 101, otherStationId: 200 }],
}

const words = ({ openWater: open, stationType }: ProjectMapMarks) =>
  `${open ? 'open ' : ''}${stationType}`

describe('markSpot', () => {
  it.each([
    [
      'every station of a connected spot, whole, and no other',
      [
        { segment: one, station: 1 },
        { segment: two, station: 0 },
      ],
      ['none', 'open t', 'open t', 't'],
    ],
    [
      'the one station of a spot with no connection',
      [{ segment: one, station: 0 }],
      ['t', 'none', 'open none', 't'],
    ],
  ])('marks %s', (_, stations, expected) => {
    const marked = markSpot(
      map,
      { stations },
      { stationType: 't' },
    ).groups[0].segments.flatMap((segment) => segment.stations)
    expect(marked.map(words)).toEqual(expected)
    for (const { segment, station } of stations) {
      const { id } = segment.stations[station]
      const at = marked.find((item) => item.id === id)
      expect(at?.combinedMarks).toEqual({
        openWater: at?.openWater,
        stationType: 't',
      })
    }
  })
})

describe('changedMarks', () => {
  it.each([
    ['its spot’s marks with the change', 101, 'open t'],
    ['the change alone for a station that has gone', 999, 't'],
  ])('gives %s', (_, id, expected) => {
    expect(words(changedMarks(map, id, { stationType: 't' }))).toBe(expected)
  })
})
