import { describe, expect, it } from 'vitest'
import {
  dragCursor,
  dragDown,
  dragFollowed,
  dragGesture,
  dragLifted,
  dragMoved,
  gestureChange,
  holdsPrimary,
  startsDrag,
} from './drag'
import type { DragGesture, DragPointer, DragPress } from './drag'
import type { Point } from './stationPositions'
import { fittedViewport, viewportFrame } from './viewport'
import type { Viewport } from './viewport'

describe('startsDrag', () => {
  it.each<[string, boolean, string, number, boolean]>([
    ['the primary mouse button', true, 'mouse', 0, true],
    ['not where nothing pans', false, 'mouse', 0, false],
    ['not the middle mouse button', true, 'mouse', 1, false],
    ['not the secondary mouse button', true, 'mouse', 2, false],
    ['not a touch', true, 'touch', 0, false],
    ['a pen', true, 'pen', 0, true],
    ['not a pen’s barrel button', true, 'pen', 2, false],
  ])('%s', (_, canPan, pointerType, button, expected) => {
    expect(startsDrag(canPan, pointerType, button)).toBe(expected)
  })
})

// buttons is a bit for each button held: 1 the primary, 2 the secondary and 4 the middle. A finger or pen on the
// screen holds the primary button.
describe('holdsPrimary', () => {
  it.each<[string, number, boolean]>([
    ['the primary button alone', 1, true],
    ['the primary button with another', 3, true],
    ['not the secondary button alone', 2, false],
    ['not no button', 0, false],
  ])('%s', (_, buttons, expected) => {
    expect(holdsPrimary(buttons)).toBe(expected)
  })
})

describe('dragCursor', () => {
  it.each<[string, boolean, boolean, ReturnType<typeof dragCursor>]>([
    ['grabbing during a drag', true, true, 'grabbing'],
    ['a grab hand where it can pan', false, true, 'grab'],
    ['the default where it can’t', false, false, undefined],
  ])('%s', (_, dragging, canPan, expected) => {
    expect(dragCursor(dragging, canPan)).toBe(expected)
  })
})

const at: Point = { x: 150, y: 90 }

function pointer(pointerId: number, from: Point, now = from): DragPointer {
  return { pointerId, from, at: now }
}

function press(
  pointers: DragPointer[],
  touch = true,
  dragging = true,
): DragPress {
  return { touch, pointers, dragging }
}

const mouse = press([pointer(1, { x: 100, y: 100 }, at)], false)
const oneFinger = press([pointer(1, { x: 100, y: 100 }, { x: 120, y: 100 })])
const twoFingers = press([
  pointer(1, { x: 100, y: 100 }, { x: 120, y: 100 }),
  pointer(2, { x: 200, y: 100 }, { x: 210, y: 90 }),
])

describe('dragDown', () => {
  const down = (pointerId: number, pointerType: string, button = 0) => ({
    pointerId,
    pointerType,
    button,
  })

  it.each<
    [
      string,
      DragPress | null,
      boolean,
      ReturnType<typeof down>,
      DragPress | null,
    ]
  >([
    [
      'starts a drag with the primary mouse button',
      null,
      true,
      down(1, 'mouse'),
      press([pointer(1, at)], false, false),
    ],
    [
      'not with a mouse where nothing pans',
      null,
      false,
      down(1, 'mouse'),
      null,
    ],
    [
      'follows a finger even where nothing pans',
      null,
      false,
      down(1, 'touch'),
      press([pointer(1, at)], true, false),
    ],
    [
      'joins a second finger to one, from where both are, as a drag',
      press([pointer(1, { x: 100, y: 100 }, { x: 120, y: 100 })], true, false),
      true,
      down(2, 'touch'),
      press([pointer(1, { x: 120, y: 100 }), pointer(2, at)]),
    ],
    ['not a third finger', twoFingers, true, down(3, 'touch'), null],
    ['not a finger during a mouse drag', mouse, true, down(2, 'touch'), null],
    [
      'not a mouse during a finger’s drag',
      oneFinger,
      true,
      down(2, 'mouse'),
      null,
    ],
    ['not a pen during a finger’s drag', oneFinger, true, down(2, 'pen'), null],
  ])('%s', (_, from, canPan, pressed, expected) => {
    expect(dragDown(from, canPan, pressed, at)).toEqual(expected)
  })
})

describe('dragMoved', () => {
  it('moves only the pointer of that id', () => {
    expect(dragMoved(twoFingers, 2, at)).toEqual(
      press([
        pointer(1, { x: 100, y: 100 }, { x: 120, y: 100 }),
        pointer(2, { x: 200, y: 100 }, at),
      ]),
    )
  })

  it('is null for a pointer that isn’t one of the press’s', () => {
    expect(dragMoved(oneFinger, 2, at)).toBeNull()
  })
})

describe('dragFollowed', () => {
  it.each<[string, DragPress, DragPress]>([
    [
      'goes on from where a mouse is, as a drag',
      press([pointer(1, { x: 100, y: 100 }, at)], false, false),
      press([pointer(1, at)], false),
    ],
    [
      'goes on from where both fingers are',
      twoFingers,
      press([pointer(1, { x: 120, y: 100 }), pointer(2, { x: 210, y: 90 })]),
    ],
  ])('%s', (_, held, expected) => {
    expect(dragFollowed(held)).toEqual(expected)
  })
})

describe('dragLifted', () => {
  it.each<[string, DragPress, number, DragPress | null]>([
    [
      'carries on with the other of two fingers, from where it is',
      twoFingers,
      2,
      press([pointer(1, { x: 120, y: 100 })]),
    ],
    ['ends with the last pointer', mouse, 1, null],
    ['leaves the press for a pointer not its own', oneFinger, 2, oneFinger],
  ])('%s', (_, held, pointerId, expected) => {
    expect(dragLifted(held, pointerId)).toEqual(expected)
  })
})

// The drawing shown at twice its size from the page's corner, so its units are half the page's pixels.
describe('dragGesture', () => {
  const halved = (point: Point) => ({ x: point.x / 2, y: point.y / 2 })

  it.each<[string, DragPress, (point: Point) => Point | null, DragGesture]>([
    [
      'a pan by the distance one pointer has moved, in the drawing’s units',
      mouse,
      halved,
      { pan: { x: 25, y: -5 } },
    ],
    [
      'a pinch from where two fingers were to where they are',
      twoFingers,
      halved,
      {
        pinch: {
          from: [
            { x: 50, y: 50 },
            { x: 100, y: 50 },
          ],
          to: [
            { x: 60, y: 50 },
            { x: 105, y: 45 },
          ],
        },
      },
    ],
    ['nothing on a drawing that isn’t shown', twoFingers, () => null, null],
  ])('%s', (_, held, inDrawing, expected) => {
    expect(dragGesture(held, inDrawing)).toEqual(expected)
  })
})

// The segment of viewport's tests: 200 by 100 with a margin of 10, fitted from (10, 30) to (190, 70). At zoom 2 it
// pans 42 up or down before only 48 of it is left in the drawing.
describe('gestureChange', () => {
  const frame = viewportFrame(
    [
      { x: 10, y: 70 },
      { x: 190, y: 70 },
      { x: 190, y: 30 },
    ],
    { width: 200, height: 100, margin: 10 },
  )
  const zoomed: Viewport = { zoom: 2, pan: { x: 0, y: 0 } }

  it.each<[string, Viewport, NonNullable<DragGesture>, Viewport]>([
    [
      'pans the view by the distance, within its limits',
      zoomed,
      { pan: { x: 30, y: 60 } },
      { zoom: 2, pan: { x: 30, y: 42 } },
    ],
    // The fingers spread from 10 apart to 40, either side of (145, 60), as zooming 4 times about it does.
    [
      'pinches the view from where the fingers were to where they are',
      fittedViewport,
      {
        pinch: {
          from: [
            { x: 140, y: 60 },
            { x: 150, y: 60 },
          ],
          to: [
            { x: 125, y: 60 },
            { x: 165, y: 60 },
          ],
        },
      },
      { zoom: 4, pan: { x: -135, y: -30 } },
    ],
  ])('%s', (_, from, gesture, expected) => {
    const { zoom, pan } = gestureChange(gesture)(from, frame)
    expect({
      zoom,
      pan: { x: Math.round(pan.x) + 0, y: Math.round(pan.y) + 0 },
    }).toEqual(expected)
  })
})
