import { dragDown, dragLifted, dragMoved } from './drag'
import type { DragPress } from './drag'
import { hovers } from './pointerTarget'
import type { Point } from './stationPositions'

// The rules of the pointer while an unsurveyed line is being placed (see usePlacingPointer). A mouse or pen places as
// it hovers, with its moves and a click. A finger places with a press: placing follows it from where it goes down, as
// it slides, and its lift commits. The press is a drag's (see DragPress), of one finger only, and nothing pans. Each
// rule gives the press after it, and whether placing follows the pointer or the press has ended.

type Pointer = { pointerId: number; pointerType: string; button: number }

// A pointer goes down. A finger with no press under way starts one, which placing follows from where it went down.
// Anything else, a second finger, or a mouse or pen, which places by its click, leaves the press as it was.
export function placingDown(
  press: DragPress | null,
  pointer: Pointer,
  at: Point,
): { press: DragPress | null; follows: boolean } {
  if (press !== null || hovers(pointer.pointerType)) {
    return { press, follows: false }
  }
  return { press: dragDown(null, false, pointer, at), follows: true }
}

// A pointer moves. Placing follows a mouse or pen wherever it is, and a finger only while it is the press's.
export function placingMove(
  press: DragPress | null,
  pointer: Omit<Pointer, 'button'>,
  at: Point,
): { press: DragPress | null; follows: boolean } {
  if (hovers(pointer.pointerType)) {
    return { press, follows: true }
  }
  const moved = press && dragMoved(press, pointer.pointerId, at)
  return moved ? { press: moved, follows: true } : { press, follows: false }
}

// A pointer is lifted, or cancelled. The press's finger ends it: lifted, it commits where it is, and cancelled, it
// commits nothing. Any other pointer leaves the press as it was.
export function placingLifted(
  press: DragPress | null,
  pointerId: number,
): { press: DragPress | null; ends: boolean } {
  const left = press && dragLifted(press, pointerId)
  return { press: left, ends: left !== press }
}

// Whether the click that ends a press of this pointer places. A mouse's or pen's does, and a finger's doesn't, as its
// lift has placed already, so its click picks nothing, whether placing goes on or has ended.
export function clickPlaces(pointerType: string) {
  return hovers(pointerType)
}
