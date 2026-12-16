import type { Point } from './stationPositions'

// How far along the shot from one point to another the point of it nearest the pointer is, as a fraction: 0 at from,
// 1 at to, and the nearer end for a pointer beyond either. A shot of no length is all at from, so it gives 0.
export function shotFraction(pointer: Point, from: Point, to: Point) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) {
    return 0
  }
  const along =
    ((pointer.x - from.x) * dx + (pointer.y - from.y) * dy) / lengthSquared
  return Math.min(1, Math.max(0, along))
}

// The point a fraction of the way along the shot from one point to another.
export function pointAlong(from: Point, to: Point, fraction: number): Point {
  return {
    x: from.x + fraction * (to.x - from.x),
    y: from.y + fraction * (to.y - from.y),
  }
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// How far a point is from the shot from one point to another, or from the nearer end where it lies beyond one.
export function distanceToShot(point: Point, from: Point, to: Point) {
  return distance(point, pointAlong(from, to, shotFraction(point, from, to)))
}
