import { describe, expect, it } from 'vitest'
import type { Box } from './fitToBox'
import type { Point } from './stationPositions'
import { fitWithUnsurveyedLines } from './unsurveyedLineFit'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'

// 200 wide and 100 high, with 10 kept clear at each edge: 180 by 80 to draw in, centred on (100, 50). The rows below
// are worked out with a stub 40 long.
const box: Box = { width: 200, height: 100, margin: 10 }

// A line east from the origin, 4 long, in two shots, and one in a shot.
const twoShots = [
  { x: 0, y: 0 },
  { x: 2, y: 0 },
  { x: 4, y: 0 },
]
const oneShot = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
]

// An unsurveyed line off a shot, at no distance unless given one.
function line(
  shot: number,
  position: number,
  direction: number,
  offset = { offsetDistance: 0, offsetDirection: 0 },
): MapUnsurveyedLine {
  return { key: 'line', shot, position, direction, ...offset }
}

// Points to a millionth of a unit, as a direction's sine or cosine of 0 can be a little off.
const rounded = (points: Point[]) =>
  points.map(({ x, y }) => ({
    x: Math.round(x * 1e6) / 1e6 || 0,
    y: Math.round(y * 1e6) / 1e6 || 0,
  }))

describe('fitWithUnsurveyedLines', () => {
  it.each<[string, Point[], MapUnsurveyedLine[], Point[], Box?]>([
    [
      'no lines, as fitToBox fits them',
      oneShot,
      [],
      [
        { x: 10, y: 50 },
        { x: 190, y: 50 },
      ],
    ],
    [
      'a line off a shot not drawn, as if there were none',
      oneShot,
      [line(1, 0.5, 90)],
      [
        { x: 10, y: 50 },
        { x: 190, y: 50 },
      ],
    ],
    // 4 * scale + 40 is 180 at a scale of 35, and the stub's end is at the left margin.
    [
      'a line off the first shot heading away west',
      twoShots,
      [line(0, 0, 270)],
      [
        { x: 50, y: 50 },
        { x: 120, y: 50 },
        { x: 190, y: 50 },
      ],
    ],
    [
      'a line off the last shot heading away east',
      twoShots,
      [line(1, 1, 90)],
      [
        { x: 10, y: 50 },
        { x: 80, y: 50 },
        { x: 150, y: 50 },
      ],
    ],
    // The start, 4 north of the shot's middle, fits the height at a scale of 20, and its stub east ends level with the
    // last station.
    [
      'a start far to the side',
      oneShot,
      [line(0, 0.5, 90, { offsetDistance: 4, offsetDirection: 0 })],
      [
        { x: 60, y: 90 },
        { x: 140, y: 90 },
      ],
    ],
    // The stub north takes 40 of the height, and the stations still fill the width.
    [
      'a stub running outward past the stations',
      oneShot,
      [line(0, 0.5, 0)],
      [
        { x: 10, y: 70 },
        { x: 190, y: 70 },
      ],
    ],
    // With no scale the start is on the stations, and its stub north is centred.
    [
      'stations all in one place',
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      [line(0, 0.5, 0, { offsetDistance: 3, offsetDirection: 90 })],
      [
        { x: 100, y: 70 },
        { x: 100, y: 70 },
      ],
    ],
    // In a box 40 high inside its margin, stubs north and south from one start, 80 from end to end, can't both fit at
    // any scale, so there is none, and they are centred.
    [
      'stubs too long for the box at any scale',
      oneShot,
      [line(0, 0.5, 0), line(0, 0.5, 180)],
      [
        { x: 100, y: 30 },
        { x: 100, y: 30 },
      ],
      { width: 200, height: 60, margin: 10 },
    ],
  ])('fits %s', (_, positions, lines, fitted, given = box) => {
    expect(rounded(fitWithUnsurveyedLines(positions, lines, given))).toEqual(
      fitted,
    )
  })
})
