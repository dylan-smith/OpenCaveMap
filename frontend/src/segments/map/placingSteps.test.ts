import { describe, expect, it } from 'vitest'
import {
  placingButtonEnabled,
  placingCommitted,
  placingGuide,
  placingMoved,
  placingPressed,
  placingTarget,
} from './placingSteps'
import type { Placing, PlacingGuide, PlacingStart } from './placingSteps'
import type { Point } from './stationPositions'
import { unsurveyedLineStub } from './unsurveyedLinePlace'

// A segment drawn east 100 from (100, 100), then south 100, at 10 of the drawing's units to one of the readings'.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
]
const scale = 10

// Halfway along the first shot, 2 to the north of it, which is drawn at (150, 80).
const start: PlacingStart = {
  shot: 0,
  position: 0.5,
  offsetDistance: 2,
  offsetDirection: 0,
}
const choosing: Placing = { step: 'start', pointer: null }
const aiming: Placing = { step: 'aim', start, pointer: null }

// Every number in a value to a millionth, as directions and distances are worked out in floating point.
function rounded(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_, part: unknown) =>
      typeof part === 'number' ? Math.round(part * 1e6) / 1e6 : part,
    ),
  )
}

describe('placingPressed', () => {
  it.each<[string, Placing | null, Placing | null]>([
    ['starts placing, choosing the start', null, choosing],
    ['ends placing while choosing the start', choosing, null],
    ['ends placing while aiming', { ...aiming, pointer: { x: 1, y: 2 } }, null],
  ])('%s', (_, placing, expected) => {
    expect(placingPressed(placing)).toEqual(expected)
  })
})

describe('placingButtonEnabled', () => {
  it.each<[string, Placing | null, Point[], boolean]>([
    ['enabled to start placing with a shot drawn', null, points, true],
    ['disabled with no shot drawn', null, [points[0]], false],
    ['enabled to end placing under way', choosing, [points[0]], true],
  ])('is %s', (_, placing, drawn, expected) => {
    expect(placingButtonEnabled(placing, drawn)).toBe(expected)
  })
})

describe('placingCommitted', () => {
  it.each<
    [string, Placing, Point, Point[], ReturnType<typeof placingCommitted>]
  >([
    [
      'commits the start off the nearest point of the surveyed line, and goes on to aiming',
      choosing,
      { x: 150, y: 80 },
      points,
      {
        placing: { step: 'aim', start, pointer: { x: 150, y: 80 } },
        placed: null,
      },
    ],
    [
      'commits a start on the surveyed line itself, at no distance',
      choosing,
      { x: 130, y: 100 },
      points,
      {
        placing: {
          step: 'aim',
          start: {
            shot: 0,
            position: 0.3,
            offsetDistance: 0,
            offsetDirection: 0,
          },
          pointer: { x: 130, y: 100 },
        },
        placed: null,
      },
    ],
    [
      'commits a start opposite a station two shots share, at the end of the first',
      choosing,
      { x: 230, y: 70 },
      points,
      {
        placing: {
          step: 'aim',
          start: {
            shot: 0,
            position: 1,
            offsetDistance: Math.hypot(3, 3),
            offsetDirection: 45,
          },
          pointer: { x: 230, y: 70 },
        },
        placed: null,
      },
    ],
    [
      'commits nothing with no shot drawn',
      choosing,
      { x: 150, y: 80 },
      [points[0]],
      { placing: choosing, placed: null },
    ],
    [
      'places the line in the direction from the start to the pointer, and ends placing',
      aiming,
      { x: 180, y: 80 },
      points,
      { placing: null, placed: { ...start, direction: 90 } },
    ],
    [
      'places nothing with the pointer on the start',
      aiming,
      { x: 150, y: 80 },
      points,
      { placing: aiming, placed: null },
    ],
  ])('%s', (_, placing, pointer, drawn, expected) => {
    expect(rounded(placingCommitted(placing, pointer, drawn, scale))).toEqual(
      rounded(expected),
    )
  })
})

describe('placingGuide', () => {
  it.each<[string, Placing, Point[], PlacingGuide | null]>([
    [
      'shows nothing choosing the start off the drawing',
      choosing,
      points,
      null,
    ],
    [
      'shows the nearest point, the pointer and how far apart they are, choosing the start',
      placingMoved(choosing, { x: 150, y: 80 }),
      points,
      {
        step: 'start',
        shot: 0,
        nearest: { x: 150, y: 100 },
        pointer: { x: 150, y: 80 },
        offsetDistance: 2,
      },
    ],
    [
      'shows nothing choosing the start with no shot drawn',
      placingMoved(choosing, { x: 150, y: 80 }),
      [points[0]],
      null,
    ],
    [
      'shows the start alone, aiming with the pointer off the drawing',
      aiming,
      points,
      { step: 'aim', shot: 0, start: { x: 150, y: 80 }, aim: null },
    ],
    [
      'shows the start alone, aiming with the pointer on the start',
      placingMoved(aiming, { x: 150, y: 80 }),
      points,
      { step: 'aim', shot: 0, start: { x: 150, y: 80 }, aim: null },
    ],
    [
      'shows the start and a stub of fixed length towards the pointer, with its direction, aiming',
      placingMoved(aiming, { x: 150, y: 20 }),
      points,
      {
        step: 'aim',
        shot: 0,
        start: { x: 150, y: 80 },
        aim: {
          pointer: { x: 150, y: 20 },
          end: { x: 150, y: 80 - unsurveyedLineStub },
          direction: 0,
        },
      },
    ],
    [
      'shows nothing aiming once the start’s shot isn’t drawn',
      aiming,
      [points[0]],
      null,
    ],
  ])('%s', (_, placing, drawn, expected) => {
    expect(rounded(placingGuide(placing, drawn, scale))).toEqual(expected)
  })
})

describe('placingTarget', () => {
  it('highlights the shot the guide is on, and nothing without a guide', () => {
    expect(placingTarget(placingGuide(aiming, points, scale))).toEqual({
      shot: 0,
    })
    expect(placingTarget(null)).toBeUndefined()
  })
})
