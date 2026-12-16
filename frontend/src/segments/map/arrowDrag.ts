import type { DragPress } from './drag'
import { stationReach } from './pointerTarget'
import { distance, distanceToShot, shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// Where a dragged arrow goes: a shot, by its position along the segment, and a fraction along it (see shotFraction).
export type ArrowDrop = { shot: number; position: number }

// Where an arrow dragged to the pointer goes, given where each station is drawn, both in the drawing's units: onto the
// drawn shot nearest the pointer, the first of equals, at the fraction of it nearest the pointer. A pointer as close to
// one of that shot's stations as it must be to be over it (see stationReach) snaps the arrow to that station, the nearer
// where both are that close. So at a station two shots share, the arrow is on whichever of them the pointer is nearer.
// Null where no shot is drawn.
export function arrowDrop(pointer: Point, points: Point[]): ArrowDrop | null {
  let shot: number | null = null
  let shotDistance = Infinity
  for (const [index, to] of points.slice(1).entries()) {
    const away = distanceToShot(pointer, points[index], to)
    if (away < shotDistance) {
      shot = index
      shotDistance = away
    }
  }
  if (shot === null) {
    return null
  }
  const from = points[shot]
  const to = points[shot + 1]
  const fromDistance = distance(pointer, from)
  const toDistance = distance(pointer, to)
  if (Math.min(fromDistance, toDistance) <= stationReach) {
    return { shot, position: fromDistance <= toDistance ? 0 : 1 }
  }
  return { shot, position: shotFraction(pointer, from, to) }
}

// The arrow a press drags once a pointer goes down on the drawing, given the press under way, the arrow it drags, or
// null, and the arrow under the pointer, or null. A pointer down on an arrow, with no press under way, starts a press
// that drags it. A pointer that joins a press drags no arrow: a second finger before the arrow has moved turns its
// press into a pan and zoom. Null for a pointer left out, as one is once the arrow has moved.
export function arrowPressed(
  press: DragPress | null,
  dragged: string | null,
  under: string | null,
): { arrow: string | null } | null {
  if (press === null) {
    return { arrow: under }
  }
  return dragged !== null && press.dragging ? null : { arrow: null }
}
