import { describe, expect, it } from 'vitest'
import { dragAnchor, dragCursor, holdsPrimary, startsDrag } from './drag'
import type { DragPress } from './drag'
import type { Viewport } from './viewport'

describe('startsDrag', () => {
  it.each<[string, boolean, string, number, boolean]>([
    ['the primary mouse button', true, 'mouse', 0, true],
    ['not where nothing pans', false, 'mouse', 0, false],
    ['not the middle mouse button', true, 'mouse', 1, false],
    ['not the secondary mouse button', true, 'mouse', 2, false],
    ['not a touch', true, 'touch', 0, false],
    ['not a pen', true, 'pen', 0, false],
  ])('%s', (_, canPan, pointerType, button, expected) => {
    expect(startsDrag(canPan, pointerType, button)).toBe(expected)
  })
})

// buttons is a bit for each button held: 1 the primary, 2 the secondary and 4 the middle.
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

describe('dragAnchor', () => {
  const zoomed: Viewport = { zoom: 2, pan: { x: 0, y: 0 } }
  const set: Viewport = { zoom: 2, pan: { x: 30, y: -10 } }
  const press: DragPress = {
    pointerId: 1,
    from: { x: 100, y: 100 },
    view: zoomed,
    set,
    dragging: true,
  }

  it('keeps the press while the view shown is the one the drag last set', () => {
    expect(
      dragAnchor(press, { zoom: 2, pan: { x: 30, y: -10 } }, { x: 150, y: 90 }),
    ).toEqual(press)
  })

  it.each<[string, Viewport]>([
    ['zoomed', { zoom: 3, pan: { x: 45, y: -15 } }],
    ['moved', { zoom: 2, pan: { x: 20, y: -10 } }],
  ])(
    'starts again from the pointer and the view shown once that is %s by something else',
    (_, shown) => {
      expect(dragAnchor(press, shown, { x: 150, y: 90 })).toEqual({
        pointerId: 1,
        from: { x: 150, y: 90 },
        view: shown,
        set: shown,
        dragging: true,
      })
    },
  )
})
