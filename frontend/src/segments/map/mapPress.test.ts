import { describe, expect, it } from 'vitest'
import type { DraggableLineMarker } from './lineMarkerDrag'
import {
  grabbed,
  pressDown,
  pressDrop,
  pressFollowed,
  pressMove,
  pressPutBack,
} from './mapPress'
import type {
  MapGrab,
  MapMove,
  MapPress,
  PressStep,
  SegmentMapMoves,
} from './mapPress'
import type { Point } from './stationPositions'
import type {
  DraggableUnsurveyedLine,
  UnsurveyedLineFrom,
} from './unsurveyedLineDrag'

// A segment drawn east 100 from (100, 100), then south 100, then a shot of no length: four stations and three shots.
const points: Point[] = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
  { x: 200, y: 200 },
]

// A line marker halfway along the first shot, first on it.
const start = { shot: 0, position: 0.5, order: 0 }
const lineMarker: DraggableLineMarker = { key: 'a', x: 150, y: 100, start }

// An unsurveyed line 3 east of halfway along the second shot, at 10 drawing units to one of the readings', heading
// east: its stub runs east from (230, 150).
const from: UnsurveyedLineFrom = {
  line: {
    shot: 1,
    position: 0.5,
    offsetDistance: 3,
    offsetDirection: 90,
    direction: 90,
  },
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
      'the line marker the pointer is over, with how far its centre is from the pointer',
      { x: 155, y: 103 },
      { kind: 'lineMarker', lineMarker: 'a', start, offset: { x: -5, y: -3 } },
    ],
    [
      'the start of an unsurveyed line the pointer is over nearer its start, with how far that is from the pointer',
      { x: 232, y: 153 },
      {
        kind: 'unsurveyedLine',
        unsurveyedLine: 'u',
        from,
        end: 'start',
        offset: { x: -2, y: -3 },
      },
    ],
    [
      'the far end of an unsurveyed line the pointer is over nearer its far end',
      { x: 255, y: 148 },
      {
        kind: 'unsurveyedLine',
        unsurveyedLine: 'u',
        from,
        end: 'far',
        offset: { x: 15, y: 2 },
      },
    ],
    ['nothing for a pointer over a station', { x: 100, y: 100 }, null],
    ['nothing for a pointer over nothing', { x: 150, y: 150 }, null],
    ['nothing on a drawing that isn’t shown', null, null],
  ])('takes %s', (_, pointer, expected) => {
    expect(grabbed(pointer, points, [lineMarker], [line])).toEqual(expected)
  })
})

const lineMarkerGrabbed: MapGrab = {
  kind: 'lineMarker',
  lineMarker: 'a',
  start,
  offset: { x: 3, y: -2 },
}
const lineGrab: MapGrab = {
  kind: 'unsurveyedLine',
  unsurveyedLine: 'u',
  from,
  end: 'start',
  offset: { x: 0, y: 0 },
}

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
    lastMove: null,
  }
}

describe('pressDown', () => {
  const at = { x: 100, y: 100 }
  const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 }
  const secondFinger = { pointerId: 2, pointerType: 'touch', button: 0 }
  const moved = () => undefined
  const lineMarkersMove: SegmentMapMoves = { lineMarker: { moved } }
  const linesMove: SegmentMapMoves = { unsurveyedLine: { moved } }

  it.each<
    [
      string,
      MapPress | null,
      { canPan: boolean; moves: SegmentMapMoves },
      MapGrab | null,
      typeof mouse,
      MapPress | null,
    ]
  >([
    [
      'starts a press that drags a line marker it takes where line markers move, though nothing pans',
      null,
      { canPan: false, moves: lineMarkersMove },
      lineMarkerGrabbed,
      mouse,
      press(lineMarkerGrabbed, false, false),
    ],
    [
      'starts a press that drags an unsurveyed line it takes where unsurveyed lines move',
      null,
      { canPan: false, moves: linesMove },
      lineGrab,
      mouse,
      press(lineGrab, false, false),
    ],
    [
      'starts nothing on a line marker where line markers can’t be moved and nothing pans',
      null,
      { canPan: false, moves: linesMove },
      lineMarkerGrabbed,
      mouse,
      null,
    ],
    [
      'starts a pan on a line marker where line markers can’t be moved',
      null,
      { canPan: true, moves: linesMove },
      lineMarkerGrabbed,
      mouse,
      press(null, false, false),
    ],
    [
      'starts nothing on nothing taken where nothing pans',
      null,
      { canPan: false, moves: lineMarkersMove },
      null,
      mouse,
      null,
    ],
    [
      'starts a pan on nothing taken where the view can pan',
      null,
      { canPan: true, moves: lineMarkersMove },
      null,
      mouse,
      press(null, false, false),
    ],
    [
      'turns a press on a line marker that hasn’t moved into a pan and zoom with a second finger',
      press(lineMarkerGrabbed, false),
      { canPan: false, moves: lineMarkersMove },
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
        lastMove: null,
      },
    ],
    [
      'leaves out a second finger once the line marker has moved',
      press(lineMarkerGrabbed, true),
      { canPan: true, moves: lineMarkersMove },
      null,
      secondFinger,
      null,
    ],
  ])('%s', (_, pressed, options, taken, pointer, expected) => {
    expect(pressDown(pressed, options, taken, pointer, at)).toEqual(expected)
  })
})

describe('pressMove', () => {
  const shown = (point: Point) => point
  const hidden = () => null
  const step = (changes: Partial<PressStep>): PressStep => ({
    gesture: null,
    move: null,
    guide: null,
    ...changes,
  })

  it.each<[string, MapPress, (point: Point) => Point | null, PressStep | null]>(
    [
      [
        'pans the view by what the pointer moved, for a press that takes nothing',
        press(null, true, false, { x: 100, y: 100 }, { x: 110, y: 90 }),
        shown,
        step({ gesture: { pan: { x: 10, y: -10 } } }),
      ],
      [
        'drops the line marker as far from the pointer as it was when taken',
        press(
          lineMarkerGrabbed,
          true,
          false,
          { x: 140, y: 102 },
          { x: 122, y: 98 },
        ),
        shown,
        step({
          move: {
            kind: 'lineMarker',
            lineMarker: 'a',
            drop: { shot: 0, position: 0.25 },
            start,
          },
        }),
      ],
      [
        'moves the unsurveyed line, with where it was, and shows the guide',
        press(lineGrab, true, false, line.start, { x: 150, y: 130 }),
        shown,
        step({
          move: {
            kind: 'unsurveyedLine',
            unsurveyedLine: 'u',
            from,
            to: {
              shot: 0,
              position: 0.5,
              offsetDistance: 3,
              offsetDirection: 180,
              direction: 90,
            },
          },
          guide: {
            step: 'start',
            shot: 0,
            nearest: { x: 150, y: 100 },
            pointer: { x: 150, y: 130 },
            offsetDistance: 3,
          },
        }),
      ],
      [
        'changes nothing on a drawing that isn’t shown',
        press(
          lineMarkerGrabbed,
          true,
          false,
          { x: 140, y: 102 },
          { x: 122, y: 98 },
        ),
        hidden,
        null,
      ],
    ],
  )('%s', (_, moving, inDrawing, expected) => {
    expect(pressMove(moving, inDrawing, { points }, 10)).toEqual(expected)
  })
})

describe('pressDrop', () => {
  const move = (position: number): MapMove => ({
    kind: 'lineMarker',
    lineMarker: 'a',
    drop: { shot: 0, position },
    start,
  })
  const step = (position: number): PressStep => ({
    gesture: null,
    move: move(position),
    guide: null,
  })
  const pressed = press(lineMarkerGrabbed, false)
  const dragged = pressFollowed(pressed, step(0.25))

  it.each<[string, MapPress | null, number, MapMove | null]>([
    ['the last move', pressFollowed(dragged, step(0.75)), 1, move(0.75)],
    [
      'the last move that took it anywhere',
      pressFollowed(dragged, null),
      1,
      move(0.25),
    ],
    ['nothing before a move', pressed, 1, null],
    ['nothing for a pointer that isn’t the press’s', dragged, 2, null],
    ['nothing with no press', null, 1, null],
  ])('drops %s', (_, dropping, pointerId, expected) => {
    expect(pressDrop(dropping, pointerId)).toEqual(expected)
  })
})

describe('pressPutBack', () => {
  it.each<[string, MapPress | null, number, MapMove | null]>([
    [
      'moves a line marker a press has moved back to where it started',
      press(lineMarkerGrabbed, true),
      1,
      { kind: 'lineMarker', lineMarker: 'a', drop: start, start },
    ],
    [
      'moves an unsurveyed line a press has moved back to where it was',
      press(lineGrab, true),
      1,
      { kind: 'unsurveyedLine', unsurveyedLine: 'u', to: from.line, from },
    ],
    ['not what hasn’t moved', press(lineMarkerGrabbed, false), 1, null],
    [
      'not for a pointer that isn’t the press’s',
      press(lineMarkerGrabbed, true),
      2,
      null,
    ],
    ['not for a press that pans', press(null, true), 1, null],
    ['not with no press', null, 1, null],
  ])('%s', (_, pressed, pointerId, expected) => {
    expect(pressPutBack(pressed, pointerId)).toEqual(expected)
  })
})
