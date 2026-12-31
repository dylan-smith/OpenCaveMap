import { describe, expect, it } from 'vitest'
import type { UnitSystem } from '../projects/api'
import { denseRows, segmentLine } from '../segments/entry/denseRows'
import { mapSegment, mapStation } from './fixtures'
import { listedSegment } from './listedSegment'

// Segment 3, with stations at 3.048 m and 3.7 m and the 12.345 m shot between them, whose readings are as given.
function segment(depths: [number, number], distance: number) {
  const drawn = mapSegment(12, 3, [
    { ...mapStation(121, 0, 0), depth: 3.048, depthReading: depths[0] },
    { ...mapStation(122, 0, 0), depth: 3.7, depthReading: depths[1] },
  ])
  const [shot] = drawn.shots
  return {
    ...drawn,
    shots: [
      { ...shot, distance: 12.345, distanceReading: distance, azimuth: 359.5 },
    ],
  }
}

describe('listedSegment', () => {
  it.each<[string, UnitSystem, ReturnType<typeof segment>, string[][]]>([
    [
      'metres to two decimals',
      'metric',
      segment([3.048, 3.7], 12.345),
      [['3.05 m'], ['12.35 m', '359.5°'], ['3.7 m']],
    ],
    [
      'feet to one',
      'imperial',
      segment([10, 12.139], 40.502),
      [['10 ft'], ['40.5 ft', '359.5°'], ['12.1 ft']],
    ],
  ])('lists the readings in %s', (_, unitSystem, segmentOfMap, expected) => {
    expect(
      denseRows(listedSegment(segmentOfMap, unitSystem)).map(({ readings }) =>
        readings.map(({ text }) => text),
      ),
    ).toEqual(expected)
  })

  it('says so where there is no survey date, and nothing where there is no name or note', () => {
    const listed = listedSegment(segment([1, 2], 3), 'metric')

    expect(segmentLine(listed)).toEqual({ text: 'No survey date', note: '' })
    expect(denseRows(listed).map(({ info }) => info)).toEqual(['', '', ''])
  })
})
