import { describe, expect, it } from 'vitest'
import type { ShotType } from '../api'
import { endOfLineBar } from './endOfLineBar'
import type { Point } from './stationPositions'

// A shot east, then one south-east, as the drawing's y runs down. A bar of length 2 across the first is upright, one
// across the second leans the other way, and one that crosses no shot runs east to west.
const line = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 20, y: 10 },
]
const r = Math.SQRT1_2

const upright = (at: Point) => ({
  from: { x: at.x, y: at.y - 1 },
  to: { x: at.x, y: at.y + 1 },
})
const acrossSouthEast = (at: Point) => ({
  from: { x: at.x + r, y: at.y - r },
  to: { x: at.x - r, y: at.y + r },
})
const eastToWest = (at: Point) => ({
  from: { x: at.x - 1, y: at.y },
  to: { x: at.x + 1, y: at.y },
})

const shots = (...types: ShotType[]) => types.map((type) => ({ type }))

describe('endOfLineBar', () => {
  it.each([
    [
      'the first station, across its one shot',
      line,
      shots('jump', 'permanent'),
      0,
      upright(line[0]),
    ],
    [
      'the last station, across its one shot',
      line,
      shots('permanent', 'jump'),
      2,
      acrossSouthEast(line[2]),
    ],
    [
      'a permanent shot before and a jump shot after, across the permanent one',
      line,
      shots('permanent', 'jump'),
      1,
      upright(line[1]),
    ],
    [
      'a jump shot before and a permanent shot after, across the permanent one',
      line,
      shots('jump', 'permanent'),
      1,
      acrossSouthEast(line[1]),
    ],
    [
      'two permanent shots, across the one arriving',
      line,
      shots('permanent', 'permanent'),
      1,
      upright(line[1]),
    ],
    [
      'two jump shots, across the one arriving',
      line,
      shots('jump', 'jump'),
      1,
      upright(line[1]),
    ],
    [
      'a one-station segment, east to west',
      [{ x: 5, y: 5 }],
      [],
      0,
      eastToWest({ x: 5, y: 5 }),
    ],
    [
      'a zero-distance shot, east to west and not across the other shot',
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 0 },
      ],
      shots('jump', 'permanent'),
      1,
      eastToWest({ x: 10, y: 0 }),
    ],
    [
      "a shot that isn't drawn, east to west",
      line.slice(0, 2),
      shots('jump', 'permanent'),
      1,
      eastToWest(line[1]),
    ],
  ])('places the bar of %s', (_, points, types, station, expected) => {
    const bar = endOfLineBar(points, types, station, 2)
    expect(bar.from.x).toBeCloseTo(expected.from.x)
    expect(bar.from.y).toBeCloseTo(expected.from.y)
    expect(bar.to.x).toBeCloseTo(expected.to.x)
    expect(bar.to.y).toBeCloseTo(expected.to.y)
  })
})
