import { describe, expect, it } from 'vitest'
import { arrowDrop, arrowPressed } from './arrowDrag'
import type { ArrowDrop } from './arrowDrag'
import type { DragPress } from './drag'
import type { Point } from './stationPositions'

// A segment drawn east 100 from (100, 100), then south 100, then a shot of no length: four stations and three shots.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
  { x: 200, y: 200 },
]

describe('arrowDrop', () => {
  it.each<[string, Point, Point[], ArrowDrop | null]>([
    [
      'a quarter along the first shot',
      { x: 125, y: 100 },
      points,
      { shot: 0, position: 0.25 },
    ],
    [
      'beside the second shot, most of the way along it',
      { x: 190, y: 160 },
      points,
      { shot: 1, position: 0.6 },
    ],
    [
      'snapped to the station a shot runs from, when close to it',
      { x: 108, y: 105 },
      points,
      { shot: 0, position: 0 },
    ],
    [
      'snapped to the station a shot runs to, when close to it',
      { x: 190, y: 98 },
      points,
      { shot: 0, position: 1 },
    ],
    [
      'beyond the end of the segment, at its first station',
      { x: 40, y: 90 },
      points,
      { shot: 0, position: 0 },
    ],
    [
      'at a station two shots share, on the first shot, which the pointer is nearer',
      { x: 195, y: 103 },
      points,
      { shot: 0, position: 1 },
    ],
    [
      'at a station two shots share, on the second shot, which the pointer is nearer',
      { x: 197, y: 106 },
      points,
      { shot: 1, position: 0 },
    ],
    [
      'beyond a station two shots end at, on the first of them',
      { x: 260, y: 260 },
      points,
      { shot: 1, position: 1 },
    ],
    [
      'on a shot of no length, at its station',
      { x: 260, y: 260 },
      [points[2], points[3]],
      { shot: 0, position: 0 },
    ],
    ['nowhere, with no shot drawn', { x: 100, y: 100 }, [points[0]], null],
  ])('drops the arrow %s', (_, pointer, drawn, expected) => {
    const drop = arrowDrop(pointer, drawn)

    // To a thousandth, as the fraction is worked out in floating point.
    expect(
      drop && { ...drop, position: Math.round(drop.position * 1000) / 1000 },
    ).toEqual(expected)
  })
})

describe('arrowPressed', () => {
  const press = (dragging: boolean): DragPress => ({
    touch: true,
    pointers: [{ pointerId: 1, from: { x: 0, y: 0 }, at: { x: 0, y: 0 } }],
    dragging,
  })

  it.each<
    [
      string,
      DragPress | null,
      string | null,
      string | null,
      ReturnType<typeof arrowPressed>,
    ]
  >([
    ['drags the arrow a press starts on', null, null, 'a', { arrow: 'a' }],
    [
      'drags nothing from a press off an arrow',
      null,
      null,
      null,
      { arrow: null },
    ],
    [
      'turns a press on an arrow that hasn’t moved into a pan and zoom with a second finger',
      press(false),
      'a',
      'b',
      { arrow: null },
    ],
    [
      'leaves out a second finger once the arrow has moved',
      press(true),
      'a',
      null,
      null,
    ],
    [
      'joins a second finger to a pan, dragging no arrow it lands on',
      press(true),
      null,
      'b',
      { arrow: null },
    ],
  ])('%s', (_, from, dragged, under, expected) => {
    expect(arrowPressed(from, dragged, under)).toEqual(expected)
  })
})
