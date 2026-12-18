import { describe, expect, it } from 'vitest'
import type { Point } from './stationPositions'
import { unsurveyedLineDragged, unsurveyedLineGrab } from './unsurveyedLineDrag'
import type { UnsurveyedLineGrab } from './unsurveyedLineDrag'

// A segment drawn east 100 from (100, 100), then south 100: three stations and two shots, at 10 drawing units to one of
// the readings'.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
]
const scale = 10

// An unsurveyed line 3 east of halfway along the second shot, heading east: its stub runs east from (230, 150).
const from = {
  shot: 1,
  position: 0.5,
  offsetDistance: 3,
  offsetDirection: 90,
  direction: 90,
  order: 1,
}
const start = { x: 230, y: 150 }
const line = { key: 'u', start, end: { x: 258, y: 150 }, from }

describe('unsurveyedLineGrab', () => {
  it.each<[string, Point, 'start' | 'far']>([
    ['its start, nearer its start', { x: 236, y: 152 }, 'start'],
    ['its start, as near both ends', { x: 244, y: 155 }, 'start'],
    ['its far end, nearer its far end', { x: 250, y: 147 }, 'far'],
  ])('takes %s', (_, pointer, end) => {
    expect(unsurveyedLineGrab(pointer, line).end).toBe(end)
  })
})

describe('unsurveyedLineDragged', () => {
  const grab = (end: 'start' | 'far'): UnsurveyedLineGrab => ({
    unsurveyedLine: 'u',
    from,
    end,
    start,
    offset: { x: 2, y: -1 },
  })

  it.each<
    [
      string,
      UnsurveyedLineGrab,
      Point,
      Point[],
      ReturnType<typeof unsurveyedLineDragged>,
    ]
  >([
    [
      'moves it onto the surveyed line, as a T, keeping its direction',
      grab('start'),
      { x: 198, y: 171 },
      points,
      {
        to: {
          shot: 1,
          position: 0.7,
          offsetDistance: 0,
          offsetDirection: 0,
          direction: 90,
        },
        guide: {
          step: 'start',
          shot: 1,
          nearest: { x: 200, y: 170 },
          pointer: { x: 200, y: 170 },
          offsetDistance: 0,
        },
      },
    ],
    [
      're-aims it towards where its far end is taken, keeping its place',
      grab('far'),
      { x: 228, y: 121 },
      points,
      {
        to: {
          shot: 1,
          position: 0.5,
          offsetDistance: 3,
          offsetDirection: 90,
          direction: 0,
        },
        guide: {
          step: 'aim',
          shot: 1,
          start,
          aim: {
            pointer: { x: 230, y: 120 },
            end: { x: 230, y: 122 },
            direction: 0,
          },
        },
      },
    ],
    [
      'leaves it where it was with its far end on its start',
      grab('far'),
      { x: 228, y: 151 },
      points,
      null,
    ],
    [
      'leaves it where it was with no shot drawn',
      grab('start'),
      { x: 198, y: 171 },
      [],
      null,
    ],
  ])('%s', (_, taken, pointer, drawn, expected) => {
    expect(unsurveyedLineDragged(taken, pointer, drawn, scale)).toEqual(
      expected,
    )
  })
})
