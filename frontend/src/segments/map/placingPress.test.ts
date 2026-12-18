import { describe, expect, it } from 'vitest'
import type { DragPress } from './drag'
import {
  clickPlaces,
  placingDown,
  placingLifted,
  placingMove,
} from './placingPress'

const at = { x: 10, y: 20 }
const there = { x: 30, y: 40 }

// One finger, id 1, down at at.
const pressed: DragPress = {
  touch: true,
  pointers: [{ pointerId: 1, from: at, at }],
  dragging: false,
}

const finger = (pointerId: number) => ({
  pointerId,
  pointerType: 'touch',
  button: 0,
})
const mouse = { pointerId: 9, pointerType: 'mouse', button: 0 }

describe('placingDown', () => {
  it.each<
    [string, DragPress | null, typeof mouse, ReturnType<typeof placingDown>]
  >([
    [
      'starts a press with a finger, followed from where it went down',
      null,
      finger(1),
      { press: pressed, follows: true },
    ],
    [
      'leaves out a second finger',
      pressed,
      finger(2),
      { press: pressed, follows: false },
    ],
    [
      'starts no press with a mouse, which places by its click',
      null,
      mouse,
      { press: null, follows: false },
    ],
  ])('%s', (_, press, pointer, expected) => {
    expect(placingDown(press, pointer, at)).toEqual(expected)
  })
})

describe('placingMove', () => {
  it.each<
    [string, DragPress | null, typeof mouse, ReturnType<typeof placingMove>]
  >([
    [
      'follows a mouse, pressed or not',
      null,
      mouse,
      { press: null, follows: true },
    ],
    [
      'follows the press’s finger as it slides',
      pressed,
      finger(1),
      {
        press: {
          ...pressed,
          pointers: [{ pointerId: 1, from: at, at: there }],
        },
        follows: true,
      },
    ],
    [
      'leaves out a second finger',
      pressed,
      finger(2),
      { press: pressed, follows: false },
    ],
    [
      'leaves out a finger with no press under way',
      null,
      finger(1),
      { press: null, follows: false },
    ],
  ])('%s', (_, press, pointer, expected) => {
    expect(placingMove(press, pointer, there)).toEqual(expected)
  })
})

describe('placingLifted', () => {
  it.each<[string, DragPress | null, number, ReturnType<typeof placingLifted>]>(
    [
      [
        'ends the press as its finger lifts',
        pressed,
        1,
        { press: null, ends: true },
      ],
      [
        'leaves the press as another finger lifts',
        pressed,
        2,
        { press: pressed, ends: false },
      ],
      [
        'ends nothing with no press under way',
        null,
        1,
        { press: null, ends: false },
      ],
    ],
  )('%s', (_, press, pointerId, expected) => {
    expect(placingLifted(press, pointerId)).toEqual(expected)
  })
})

describe('clickPlaces', () => {
  it.each([
    ['mouse', true],
    ['pen', true],
    ['touch', false],
  ])('for a %s gives %s', (pointerType, expected) => {
    expect(clickPlaces(pointerType)).toBe(expected)
  })
})
