import { describe, expect, it } from 'vitest'
import { fitScale, fitToBox } from './fitToBox'
import type { Box } from './fitToBox'
import type { Point } from './stationPositions'

// 200 wide and 100 high, with 10 kept clear at each edge: 180 by 80 to draw in, centred on (100, 50).
const box: Box = { width: 200, height: 100, margin: 10 }

describe('fitToBox', () => {
  it.each<[string, Point[], Point[]]>([
    ['nothing', [], []],
    ['a single station, in the centre', [{ x: 5, y: -3 }], [{ x: 100, y: 50 }]],
    [
      'stations all in one place, in the centre',
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      [
        { x: 100, y: 50 },
        { x: 100, y: 50 },
      ],
    ],
    [
      'a line east, across the width',
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
      [
        { x: 10, y: 50 },
        { x: 190, y: 50 },
      ],
    ],
    [
      'a line north, up the height, with north at the top',
      [
        { x: 0, y: 0 },
        { x: 0, y: 3 },
      ],
      [
        { x: 100, y: 90 },
        { x: 100, y: 10 },
      ],
    ],
    [
      'a wide segment, by its width',
      [
        { x: 0, y: 0 },
        { x: 9, y: 0 },
        { x: 9, y: 2 },
      ],
      [
        { x: 10, y: 70 },
        { x: 190, y: 70 },
        { x: 190, y: 30 },
      ],
    ],
    [
      'a tall segment, by its height, centred across',
      [
        { x: 0, y: 0 },
        { x: -2, y: 0 },
        { x: -2, y: -4 },
      ],
      [
        { x: 120, y: 10 },
        { x: 80, y: 10 },
        { x: 80, y: 90 },
      ],
    ],
  ])('fits %s', (_, points, fitted) => {
    expect(fitToBox(points, box)).toEqual(fitted)
  })
})

describe('fitScale', () => {
  it.each<[string, Point[], number]>([
    ['nothing', [], 0],
    ['a single station', [{ x: 5, y: -3 }], 0],
    [
      'stations all in one place',
      [
        { x: 1, y: 1 },
        { x: 1, y: 1 },
      ],
      0,
    ],
    [
      'a line east, by its width',
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
      60,
    ],
    [
      'a line north, by its height',
      [
        { x: 0, y: 0 },
        { x: 0, y: 4 },
      ],
      20,
    ],
    [
      'a segment, by whichever span fills the box first',
      [
        { x: 0, y: 0 },
        { x: 9, y: 0 },
        { x: 9, y: 8 },
      ],
      10,
    ],
  ])('gives the box units to a reading unit for %s', (_, points, scale) => {
    expect(fitScale(points, box)).toBe(scale)
  })
})
