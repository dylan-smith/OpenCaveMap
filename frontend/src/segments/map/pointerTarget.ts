import type { SegmentMapHighlight } from './SegmentMap'
import type { Point } from './stationPositions'

// How far from a station's centre, and from a shot's line, the pointer is over it, in the drawing's units. Both are
// wider than what is drawn, so a small dot or a thin line is easy to point at.
export const stationReach = 12
export const shotReach = 8

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// How far a point is from the line between two others, or from the nearer end where it lies beyond one.
function distanceToShot(point: Point, from: Point, to: Point) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  const along =
    lengthSquared === 0
      ? 0
      : ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared
  const t = Math.min(1, Math.max(0, along))
  return distance(point, { x: from.x + t * dx, y: from.y + t * dy })
}

// The index of the smallest distance within reach, the first of equals, or null where none is.
function nearest(distances: number[], reach: number) {
  let found: number | null = null
  for (const [index, value] of distances.entries()) {
    if (value <= reach && (found === null || value < distances[found])) {
      found = index
    }
  }
  return found
}

// The station or shot the pointer is over, given where the pointer is and where each station is drawn, both in the
// drawing's units. A station within reach wins over any shot, so a station at the end of a shot can be picked out, and
// the nearest wins among several, so stacked stations can each be reached. Nothing within reach gives nothing.
export function pointerTarget(
  pointer: Point,
  points: Point[],
): SegmentMapHighlight | undefined {
  const station = nearest(
    points.map((point) => distance(pointer, point)),
    stationReach,
  )
  if (station !== null) {
    return { station }
  }
  const shot = nearest(
    points
      .slice(1)
      .map((to, index) => distanceToShot(pointer, points[index], to)),
    shotReach,
  )
  return shot === null ? undefined : { shot }
}

// Whether a pointer of this type hovers. A mouse or pen rests over what it points at, but a touch has nothing resting
// on the screen between taps, so it hovers over nothing.
export function hovers(pointerType: string) {
  return pointerType !== 'touch'
}

// The shot a click or tap on the drawing picks, by its position along the segment, given what it is over (see
// pointerTarget) and whether it ends a drag of the drawing. A click that ends a drag picks nothing, wherever the drag
// let go, and so does one on a station or on nothing.
export function clickedShot(
  target: SegmentMapHighlight | undefined,
  endsDrag: boolean,
): number | null {
  return !endsDrag && target !== undefined && 'shot' in target
    ? target.shot
    : null
}

// Whether two targets are the same station or shot, or both nothing.
export function sameTarget(
  a: SegmentMapHighlight | undefined,
  b: SegmentMapHighlight | undefined,
) {
  if (a === undefined || b === undefined) {
    return a === b
  }
  return 'station' in a
    ? 'station' in b && a.station === b.station
    : 'shot' in b && a.shot === b.shot
}

// Where on the page a drawing is shown, as an element's bounding rectangle gives it.
export type ShownBox = {
  left: number
  top: number
  width: number
  height: number
}

// The pointer's position on the page converted to the drawing's units. The drawing keeps its shape, scaled to fit the
// box it is shown in and centred there, as an SVG's viewBox is by default. Null for a drawing that isn't shown.
export function drawingPoint(
  pointer: Point,
  shown: ShownBox,
  drawing: { width: number; height: number },
): Point | null {
  const scale = Math.min(
    shown.width / drawing.width,
    shown.height / drawing.height,
  )
  if (!(scale > 0)) {
    return null
  }
  return {
    x:
      (pointer.x - shown.left - (shown.width - drawing.width * scale) / 2) /
      scale,
    y:
      (pointer.y - shown.top - (shown.height - drawing.height * scale) / 2) /
      scale,
  }
}
