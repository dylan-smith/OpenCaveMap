import { describe, expect, it } from 'vitest'
import { compassDirection, nearestPoint, offsetFrom } from './nearestPoint'
import type { SurveyedLinePoint } from './nearestPoint'
import type { Point } from './stationPositions'

// A segment drawn east 100 from (100, 100), then south 100, then a shot of no length: four stations and three shots.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
  { x: 200, y: 200 },
]

// A segment drawn as a V, down from (100, 200) to (150, 100) and back down to (200, 200), so a point below its middle
// is as near one shot as the other.
const vee: Point[] = [
  { x: 100, y: 200 },
  { x: 150, y: 100 },
  { x: 200, y: 200 },
]

// To a thousandth, as the point is worked out in floating point.
function rounded(found: SurveyedLinePoint | null) {
  const round = (value: number) => Math.round(value * 1000) / 1000
  return (
    found && {
      shot: found.shot,
      position: round(found.position),
      at: { x: round(found.at.x), y: round(found.at.y) },
    }
  )
}

describe('nearestPoint', () => {
  it.each<[string, Point, Point[], SurveyedLinePoint | null]>([
    [
      'a quarter along the first shot',
      { x: 125, y: 100 },
      points,
      { shot: 0, position: 0.25, at: { x: 125, y: 100 } },
    ],
    [
      'beside the second shot, most of the way along it',
      { x: 190, y: 160 },
      points,
      { shot: 1, position: 0.6, at: { x: 200, y: 160 } },
    ],
    [
      'close to a station, not at the station',
      { x: 108, y: 105 },
      points,
      { shot: 0, position: 0.08, at: { x: 108, y: 100 } },
    ],
    [
      'beyond the end of the segment, at its first station',
      { x: 40, y: 90 },
      points,
      { shot: 0, position: 0, at: { x: 100, y: 100 } },
    ],
    [
      'near a station two shots share, on the first shot, which the point is nearer',
      { x: 195, y: 103 },
      points,
      { shot: 0, position: 0.95, at: { x: 195, y: 100 } },
    ],
    [
      'near a station two shots share, on the second shot, which the point is nearer',
      { x: 197, y: 106 },
      points,
      { shot: 1, position: 0.06, at: { x: 200, y: 106 } },
    ],
    [
      'opposite a station two shots share, at the end of the first',
      { x: 230, y: 70 },
      points,
      { shot: 0, position: 1, at: { x: 200, y: 100 } },
    ],
    [
      'beyond a station two shots end at, on the first of them',
      { x: 260, y: 260 },
      points,
      { shot: 1, position: 1, at: { x: 200, y: 200 } },
    ],
    [
      'as near two shots, on the first of them',
      { x: 150, y: 200 },
      vee,
      { shot: 0, position: 0.2, at: { x: 110, y: 180 } },
    ],
    [
      'on a shot of no length, at its station',
      { x: 260, y: 260 },
      [points[2], points[3]],
      { shot: 0, position: 0, at: { x: 200, y: 200 } },
    ],
    ['nowhere, with no shot drawn', { x: 100, y: 100 }, [points[0]], null],
  ])('finds %s', (_, point, drawn, expected) => {
    expect(rounded(nearestPoint(point, drawn))).toEqual(expected)
  })
})

describe('compassDirection', () => {
  const from = { x: 100, y: 100 }

  it.each<[string, Point, number | null]>([
    ['north, up the drawing', { x: 100, y: 60 }, 0],
    ['east', { x: 140, y: 100 }, 90],
    ['south, down the drawing', { x: 100, y: 140 }, 180],
    ['west', { x: 60, y: 100 }, 270],
    ['north-east', { x: 130, y: 70 }, 45],
    ['just west of north, below 360', { x: 99, y: 0 }, 359.427],
    ['none, to the same place', { x: 100, y: 100 }, null],
    [
      'none, to a point floating point has moved by a little',
      { x: 100 + 1e-9, y: 100 - 1e-9 },
      null,
    ],
  ])('gives %s', (_, to, expected) => {
    const direction = compassDirection(from, to)

    expect(
      direction === null ? null : Math.round(direction * 1000) / 1000,
    ).toBe(expected)
  })
})

describe('offsetFrom', () => {
  const from = { x: 100, y: 100 }

  it.each<[string, Point, number, ReturnType<typeof offsetFrom>]>([
    [
      'the distance in the readings’ unit and the compass direction',
      { x: 130, y: 60 },
      10,
      { offsetDistance: 5, offsetDirection: 36.86989764584402 },
    ],
    [
      'no distance, and the direction 0, from the same place',
      { x: 100, y: 100 },
      10,
      { offsetDistance: 0, offsetDirection: 0 },
    ],
    [
      'no distance on a drawing with no scale',
      { x: 100, y: 140 },
      0,
      { offsetDistance: 0, offsetDirection: 180 },
    ],
  ])('gives %s', (_, to, scale, expected) => {
    expect(offsetFrom(from, to, scale)).toEqual(expected)
  })
})
