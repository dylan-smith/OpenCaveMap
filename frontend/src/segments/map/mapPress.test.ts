import { describe, expect, it } from 'vitest'
import type { ArrowGrab, DraggableArrow } from './arrowDrag'
import { grabbed, pressDown, pressMove, pressPutBack } from './mapPress'
import type { MapGrab, MapPress } from './mapPress'
import type { Point } from './stationPositions'
import type {
  DraggableUnsurveyedLine,
  UnsurveyedLineGrab,
} from './unsurveyedLineDrag'

// A segment drawn east 100 from (100, 100), then south 100, then a shot of no length: four stations and three shots.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
  { x: 200, y: 200 },
]

// An arrow halfway along the first shot, first on it.
const start = { shot: 0, position: 0.5, order: 0 }
const arrow: DraggableArrow = { key: 'a', x: 150, y: 100, start }

// An unsurveyed line 3 east of halfway along the second shot, at 10 drawing units to one of the readings', heading
// east: its stub runs east from (230, 150).
const from = {
  shot: 1,
  position: 0.5,
  offsetDistance: 3,
  offsetDirection: 90,
  direction: 90,
  order: 0,
}
const line: DraggableUnsurveyedLine = {
  key: 'u',
  start: { x: 230, y: 150 },
  end: { x: 270, y: 150 },
  from,
}

describe('grabbed', () => {
  it.each<[string, Point | null, MapGrab | null]>([
    [
      'the arrow the pointer is over, with how far its centre is from the pointer',
      { x: 155, y: 103 },
      { arrow: 'a', start, offset: { x: -5, y: -3 } },
    ],
    [
      'the start of an unsurveyed line the pointer is over nearer its start, with how far that is from the pointer',
      { x: 232, y: 153 },
      {
        unsurveyedLine: 'u',
        from,
        end: 'start',
        start: line.start,
        offset: { x: -2, y: -3 },
      },
    ],
    [
      'the far end of an unsurveyed line the pointer is over nearer its far end',
      { x: 255, y: 148 },
      {
        unsurveyedLine: 'u',
        from,
        end: 'far',
        start: line.start,
        offset: { x: 15, y: 2 },
      },
    ],
    ['nothing for a pointer over a station', { x: 100, y: 100 }, null],
    ['nothing for a pointer over nothing', { x: 150, y: 150 }, null],
    ['nothing on a drawing that isn’t shown', null, null],
  ])('takes %s', (_, pointer, expected) => {
    expect(grabbed(pointer, points, [arrow], [line])).toEqual(expected)
  })
})

const grab: ArrowGrab = { arrow: 'a', start, offset: { x: 3, y: -2 } }

function press(
  taken: MapGrab | null,
  dragging: boolean,
  touch = true,
  pressedAt: Point = { x: 100, y: 100 },
  at: Point = pressedAt,
): MapPress {
  return {
    touch,
    pointers: [{ pointerId: 1, from: pressedAt, at }],
    dragging,
    grab: taken,
  }
}

describe('pressDown', () => {
  const at = { x: 100, y: 100 }
  const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 }
  const secondFinger = { pointerId: 2, pointerType: 'touch', button: 0 }

  it.each<
    [
      string,
      MapPress | null,
      boolean,
      MapGrab | null,
      typeof mouse,
      MapPress | null,
    ]
  >([
    [
      'starts a press that drags what it takes, where nothing pans',
      null,
      false,
      grab,
      mouse,
      press(grab, false, false),
    ],
    [
      'starts nothing on nothing taken where nothing pans',
      null,
      false,
      null,
      mouse,
      null,
    ],
    [
      'starts a pan on nothing taken where the view can pan',
      null,
      true,
      null,
      mouse,
      press(null, false, false),
    ],
    [
      'turns a press on an arrow that hasn’t moved into a pan and zoom with a second finger',
      press(grab, false),
      false,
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
      'leaves out a second finger once the arrow has moved',
      press(grab, true),
      true,
      null,
      secondFinger,
      null,
    ],
  ])('%s', (_, pressed, canPan, taken, pointer, expected) => {
    expect(pressDown(pressed, canPan, taken, pointer, at)).toEqual(expected)
  })
})

describe('pressMove', () => {
  const shown = (point: Point) => point
  const hidden = () => null
  const lineStart: UnsurveyedLineGrab = {
    unsurveyedLine: 'u',
    from,
    end: 'start',
    start: line.start,
    offset: { x: 0, y: 0 },
  }

  it.each<
    [
      string,
      MapPress,
      (point: Point) => Point | null,
      ReturnType<typeof pressMove>,
    ]
  >([
    [
      'pans the view by what the pointer moved, for a press off an arrow',
      press(null, true, false, { x: 100, y: 100 }, { x: 110, y: 90 }),
      shown,
      { gesture: { pan: { x: 10, y: -10 } } },
    ],
    [
      'drops the arrow as far from the pointer as it was when taken',
      press(grab, true, false, { x: 140, y: 102 }, { x: 122, y: 98 }),
      shown,
      { arrow: 'a', drop: { shot: 0, position: 0.25 }, start },
    ],
    [
      'moves the unsurveyed line, with where it was and the guide',
      press(lineStart, true, false, line.start, { x: 150, y: 130 }),
      shown,
      {
        unsurveyedLine: 'u',
        from,
        to: {
          shot: 0,
          position: 0.5,
          offsetDistance: 3,
          offsetDirection: 180,
          direction: 90,
        },
        guide: {
          step: 'start',
          shot: 0,
          nearest: { x: 150, y: 100 },
          pointer: { x: 150, y: 130 },
          offsetDistance: 3,
        },
      },
    ],
    [
      'does nothing on a drawing that isn’t shown',
      press(grab, true, false, { x: 140, y: 102 }, { x: 122, y: 98 }),
      hidden,
      null,
    ],
  ])('%s', (_, moved, inDrawing, expected) => {
    expect(pressMove(moved, inDrawing, points, 10)).toEqual(expected)
  })
})

describe('pressPutBack', () => {
  it.each<[string, MapPress | null, number, MapGrab | null]>([
    ['puts back what a press has moved', press(grab, true), 1, grab],
    ['not what hasn’t moved', press(grab, false), 1, null],
    ['not for a pointer that isn’t the press’s', press(grab, true), 2, null],
    ['not for a press that pans', press(null, true), 1, null],
    ['not with no press', null, 1, null],
  ])('%s', (_, pressed, pointerId, expected) => {
    expect(pressPutBack(pressed, pointerId)).toEqual(expected)
  })
})
