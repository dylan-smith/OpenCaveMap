import { describe, expect, it } from 'vitest'
import { denseRows, segmentLine } from '../segments/entry/denseRows'
import { mapSegment, mapStation } from './fixtures'
import { listedSegment } from './listedSegment'

// Segment 3 of a project in feet, whose stations and shot are 10 m in depth and distance, with no survey date, name or
// note.
const drawn = mapSegment(12, 3, [
  { ...mapStation(121, 0, 0), depthReading: 32.808 },
  { ...mapStation(122, 0, 0), depthReading: 32.808 },
])
const segment = {
  ...drawn,
  shots: [{ ...drawn.shots[0], distanceReading: 32.808, azimuth: 359.5 }],
}

describe('listedSegment', () => {
  it("lists the readings in the project's unit system, rounded", () => {
    expect(
      denseRows(listedSegment(segment, 'imperial')).map(({ readings }) =>
        readings.map(({ text }) => text),
      ),
    ).toEqual([['32.8 ft'], ['32.8 ft', '359.5°'], ['32.8 ft']])
  })

  it('says so where there is no survey date, and nothing where there is no name or note', () => {
    const listed = listedSegment(segment, 'imperial')

    expect(segmentLine(listed)).toEqual({ text: 'No survey date', note: '' })
    expect(denseRows(listed).map(({ info }) => info)).toEqual(['', '', ''])
  })
})
