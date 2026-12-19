import { describe, expect, it } from 'vitest'
import type { ShotType } from '../api'
import { placedStationLabels, stationLabel } from './stationLabel'
import type { Point } from './stationPositions'

// A shot east, then one south-east, as the drawing's y runs down. The left of a shot east is north, and of one
// south-east is north-east.
const line = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 20, y: 10 },
]
const r = Math.SQRT1_2

// How far the middle of the "T" is from its station: clear of a dot of radius 5, a highlighted one of radius 9, or an
// open-water disc of radius 15, by a gap of 3 and half the "T"'s height, 0.36 of its font size of 13, or 18 highlighted.
const plain = 5 + 3 + 13 * 0.36
const highlighted = 9 + 3 + 18 * 0.36
const inOpenWater = 15 + 3 + 13 * 0.36

const north = (at: Point, by: number) => ({ x: at.x, y: at.y - by })
const northEast = (at: Point, by: number) => ({
  x: at.x + r * by,
  y: at.y - r * by,
})
const east = (at: Point, by: number) => ({ x: at.x + by, y: at.y })

const shots = (...types: ShotType[]) => types.map((type) => ({ type }))
const neither = { openWater: false, highlighted: false }

describe('stationLabel', () => {
  it.each([
    [
      'the first station, left of its one shot',
      line,
      shots('permanent', 'permanent'),
      0,
      neither,
      north(line[0], plain),
      13,
    ],
    [
      'a middle station, left of the shot arriving',
      line,
      shots('permanent', 'permanent'),
      1,
      neither,
      north(line[1], plain),
      13,
    ],
    [
      'a middle station, left of the permanent shot after a jump shot',
      line,
      shots('jump', 'permanent'),
      1,
      neither,
      northEast(line[1], plain),
      13,
    ],
    [
      'the last station, left of its one shot',
      line,
      shots('permanent', 'permanent'),
      2,
      neither,
      northEast(line[2], plain),
      13,
    ],
    [
      'a station in open water, outside its disc',
      line,
      shots('permanent', 'permanent'),
      0,
      { openWater: true, highlighted: false },
      north(line[0], inOpenWater),
      13,
    ],
    [
      'a highlighted station, larger and outside its larger dot',
      line,
      shots('permanent', 'permanent'),
      0,
      { openWater: false, highlighted: true },
      north(line[0], highlighted),
      18,
    ],
    [
      'a one-station segment, east',
      [{ x: 5, y: 5 }],
      [],
      0,
      neither,
      east({ x: 5, y: 5 }, plain),
      13,
    ],
    [
      'a station whose shot is drawn with no length, east and not beside its other shot',
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 0 },
      ],
      shots('jump', 'permanent'),
      1,
      neither,
      east({ x: 10, y: 0 }, plain),
      13,
    ],
  ])(
    'places the "T" of %s',
    (_, points, types, station, marks, expected, fontSize) => {
      const label = stationLabel(points, types, station, marks)
      expect(label.x).toBeCloseTo(expected.x)
      expect(label.y).toBeCloseTo(expected.y)
      expect(label.fontSize).toBe(fontSize)
    },
  )
})

describe('placedStationLabels', () => {
  it('places a "T" beside each T station only, the highlighted one larger', () => {
    const readings = {
      stations: [
        { openWater: false, stationType: 't' as const },
        { openWater: false, stationType: 'endOfLine' as const },
        { openWater: true, stationType: 't' as const },
      ],
      shots: shots('permanent', 'permanent'),
    }

    expect(
      placedStationLabels(line, readings, 2).map(
        ({ station, fontSize, text }) => [station, fontSize, text],
      ),
    ).toEqual([
      [0, 13, 'T'],
      [2, 18, 'T'],
    ])
  })
})
