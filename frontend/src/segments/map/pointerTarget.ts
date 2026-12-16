import type { SegmentMapHighlight } from './SegmentMap'
import { pointAlong, shotFraction } from './shotFraction'
import type { Point } from './stationPositions'

// What the pointer can be over on a segment map: a station or a shot, by its position along the segment, or an arrow,
// by the key it was given with (see MapLineMarker).
export type SegmentMapTarget = SegmentMapHighlight | { arrow: string }

// An arrow, by its key, where it is drawn.
export type ArrowAt = Point & { key: string }

// How far from a station's or an arrow's centre, and from a shot's line, the pointer is over it, in the drawing's units.
// Each is wider than what is drawn, so a small dot, arrowhead or thin line is easy to point at, or touch.
export const stationReach = 12
export const arrowReach = 12
export const shotReach = 8

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// How far a point is from the line between two others, or from the nearer end where it lies beyond one.
function distanceToShot(point: Point, from: Point, to: Point) {
  return distance(point, pointAlong(from, to, shotFraction(point, from, to)))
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

// The arrow nearest the pointer within reach, with how far it is, or null where none is. Of arrows as near as each
// other, as two at one spot are, the last given wins, as it is drawn on top.
function nearestArrow(pointer: Point, arrows: ArrowAt[]) {
  let found: { key: string; away: number } | null = null
  for (const arrow of arrows) {
    const away = distance(pointer, arrow)
    if (away <= (found?.away ?? arrowReach)) {
      found = { key: arrow.key, away }
    }
  }
  return found
}

// The arrow, station or shot the pointer is over, given where the pointer is, where each station is drawn and where
// each arrow is, in the order they are drawn, all in the drawing's units. An arrow within reach wins over a station
// within reach where the pointer is at least as near the arrow, so an arrow on a station wins and a station beside an
// arrow can still be reached, and over any shot, as it is drawn over them. A station within reach wins over any shot,
// so a station at the end of a shot can be picked out, and the nearest wins among several, so stacked stations can
// each be reached. Nothing within reach gives nothing.
export function pointerTarget(
  pointer: Point,
  points: Point[],
  arrows: ArrowAt[] = [],
): SegmentMapTarget | undefined {
  const arrow = nearestArrow(pointer, arrows)
  const stationDistances = points.map((point) => distance(pointer, point))
  const station = nearest(stationDistances, stationReach)
  if (
    arrow !== null &&
    (station === null || arrow.away <= stationDistances[station])
  ) {
    return { arrow: arrow.key }
  }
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

// The shot or arrow a click or tap on the drawing picks, given what it is over (see pointerTarget) and whether it ends a
// drag of the drawing. A click that ends a drag picks nothing, wherever the drag let go, and so does one on a station or
// on nothing.
export function clickedTarget(
  target: SegmentMapTarget | undefined,
  endsDrag: boolean,
): { shot: number } | { arrow: string } | null {
  return endsDrag || target === undefined || 'station' in target ? null : target
}

// Whether two targets are the same station, shot or arrow, or both nothing.
export function sameTarget(
  a: SegmentMapTarget | undefined,
  b: SegmentMapTarget | undefined,
) {
  if (a === undefined || b === undefined) {
    return a === b
  }
  if ('station' in a) {
    return 'station' in b && a.station === b.station
  }
  return 'shot' in a
    ? 'shot' in b && a.shot === b.shot
    : 'arrow' in b && a.arrow === b.arrow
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
