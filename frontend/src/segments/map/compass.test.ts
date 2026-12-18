import { describe, expect, it } from 'vitest'
import { compassDirection, offsetFrom } from './compass'
import type { Point } from './stationPositions'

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
