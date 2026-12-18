import { describe, expect, it } from 'vitest'
import {
  lineMarkerDrop,
  grabbedLineMarker,
  pressDown,
  pressMove,
  pressPutBack,
} from './lineMarkerDrag'
import type {
  LineMarkerDrop,
  LineMarkerGrab,
  LineMarkerPress,
  DraggableLineMarker,
} from './lineMarkerDrag'
import type { Point } from './stationPositions'

// A segment drawn east 100 from (100, 100), then south 100, then a shot of no length: four stations and three shots.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
  { x: 200, y: 200 },
]

describe('lineMarkerDrop', () => {
  it.each<[string, Point, Point[], LineMarkerDrop | null]>([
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
      'where it is dropped close to a station, not at the station',
      { x: 108, y: 105 },
      points,
      { shot: 0, position: 0.08 },
    ],
    [
      'beyond the end of the segment, at its first station',
      { x: 40, y: 90 },
      points,
      { shot: 0, position: 0 },
    ],
    [
      'near a station two shots share, on the first shot, which the point is nearer',
      { x: 195, y: 103 },
      points,
      { shot: 0, position: 0.95 },
    ],
    [
      'near a station two shots share, on the second shot, which the point is nearer',
      { x: 197, y: 106 },
      points,
      { shot: 1, position: 0.06 },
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
  ])('drops the line marker %s', (_, point, drawn, expected) => {
    const drop = lineMarkerDrop(point, drawn)

    // To a thousandth, as the fraction is worked out in floating point.
    expect(
      drop && { ...drop, position: Math.round(drop.position * 1000) / 1000 },
    ).toEqual(expected)
  })
})

// A line marker halfway along the first shot, first on it.
const start = { shot: 0, position: 0.5, order: 0 }
const lineMarker: DraggableLineMarker = { key: 'a', x: 150, y: 100, start }

describe('grabbedLineMarker', () => {
  it.each<[string, Point | null, LineMarkerGrab | null]>([
    [
      'the line marker the pointer is over, with how far its centre is from the pointer',
      { x: 155, y: 103 },
      { lineMarker: 'a', start, offset: { x: -5, y: -3 } },
    ],
    ['nothing for a pointer over a station', { x: 100, y: 100 }, null],
    ['nothing for a pointer over nothing', { x: 150, y: 150 }, null],
    ['nothing on a drawing that isn’t shown', null, null],
  ])('takes %s', (_, pointer, expected) => {
    expect(grabbedLineMarker(pointer, points, [lineMarker])).toEqual(expected)
  })
})

const grab: LineMarkerGrab = { lineMarker: 'a', start, offset: { x: 3, y: -2 } }

function press(
  grabbed: LineMarkerGrab | null,
  dragging: boolean,
  touch = true,
  from: Point = { x: 100, y: 100 },
  at: Point = from,
): LineMarkerPress {
  return {
    touch,
    pointers: [{ pointerId: 1, from, at }],
    dragging,
    grab: grabbed,
  }
}

describe('pressDown', () => {
  const at = { x: 100, y: 100 }
  const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 }
  const secondFinger = { pointerId: 2, pointerType: 'touch', button: 0 }

  it.each<
    [
      string,
      LineMarkerPress | null,
      boolean,
      boolean,
      LineMarkerGrab | null,
      typeof mouse,
      LineMarkerPress | null,
    ]
  >([
    [
      'starts a press that drags the line marker taken, where nothing pans',
      null,
      false,
      true,
      grab,
      mouse,
      press(grab, false, false),
    ],
    [
      'starts nothing on a line marker where line markers can’t be moved and nothing pans',
      null,
      false,
      false,
      grab,
      mouse,
      null,
    ],
    [
      'starts a pan on a line marker where line markers can’t be moved',
      null,
      true,
      false,
      grab,
      mouse,
      press(null, false, false),
    ],
    [
      'starts a pan off a line marker where the view can pan',
      null,
      true,
      true,
      null,
      mouse,
      press(null, false, false),
    ],
    [
      'turns a press on a line marker that hasn’t moved into a pan and zoom with a second finger',
      press(grab, false),
      false,
      true,
      null,
      secondFinger,
      {
        touch: true,
        pointers: [
          { pointerId: 1, from: at, at },
          { pointerId: 2, from: at, at },
        ],
        dragging: true,
        grab: null,
      },
    ],
    [
      'leaves out a second finger once the line marker has moved',
      press(grab, true),
      true,
      true,
      null,
      secondFinger,
      null,
    ],
  ])('%s', (_, from, canPan, takesLineMarkers, grabbed, pointer, expected) => {
    expect(
      pressDown(from, { canPan, takesLineMarkers }, grabbed, pointer, at),
    ).toEqual(expected)
  })
})

describe('pressMove', () => {
  const shown = (point: Point) => point
  const hidden = () => null

  it.each<
    [
      string,
      LineMarkerPress,
      (point: Point) => Point | null,
      ReturnType<typeof pressMove>,
    ]
  >([
    [
      'pans the view by what the pointer moved, for a press off a line marker',
      press(null, true, false, { x: 100, y: 100 }, { x: 110, y: 90 }),
      shown,
      { gesture: { pan: { x: 10, y: -10 } } },
    ],
    [
      'drops the line marker as far from the pointer as it was when taken',
      press(grab, true, false, { x: 140, y: 102 }, { x: 122, y: 98 }),
      shown,
      { lineMarker: 'a', drop: { shot: 0, position: 0.25 }, start },
    ],
    [
      'does nothing on a drawing that isn’t shown',
      press(grab, true, false, { x: 140, y: 102 }, { x: 122, y: 98 }),
      hidden,
      null,
    ],
  ])('%s', (_, moved, inDrawing, expected) => {
    expect(pressMove(moved, inDrawing, points)).toEqual(expected)
  })
})

describe('pressPutBack', () => {
  it.each<
    [string, LineMarkerPress | null, number, ReturnType<typeof pressPutBack>]
  >([
    [
      'puts back the line marker a press has moved, where it was',
      press(grab, true),
      1,
      { lineMarker: 'a', start },
    ],
    ['not one that hasn’t moved', press(grab, false), 1, null],
    ['not for a pointer that isn’t the press’s', press(grab, true), 2, null],
    ['not for a press that pans', press(null, true), 1, null],
    ['not with no press', null, 1, null],
  ])('%s', (_, from, pointerId, expected) => {
    expect(pressPutBack(from, pointerId)).toEqual(expected)
  })
})
