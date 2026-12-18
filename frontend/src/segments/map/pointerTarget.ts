import type { SegmentMapHighlight } from './SegmentMap'
import { distance, distanceToShot } from './shotFraction'
import type { Point } from './stationPositions'

// What the pointer can be over on a segment map: a station or a shot, by its position along the segment, or a line
// marker, by the key it was given with (see MapLineMarker).
export type SegmentMapTarget = SegmentMapHighlight | { lineMarker: string }

// A line marker, by its key, where it is drawn.
export type LineMarkerAt = Point & { key: string }

// How far from a station's or a line marker's centre, and from a shot's line, the pointer is over it, in the drawing's
// units. Each is wider than what is drawn, so a small dot, line marker or thin line is easy to point at, or touch.
export const stationReach = 12
export const lineMarkerReach = 12
export const shotReach = 8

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

// The line marker nearest the pointer within reach, with how far it is, or null where none is. Of line markers as near
// as each other, as two at one spot are, the last given wins, as it is drawn on top.
function nearestLineMarker(pointer: Point, lineMarkers: LineMarkerAt[]) {
  let found: { key: string; away: number } | null = null
  for (const lineMarker of lineMarkers) {
    const away = distance(pointer, lineMarker)
    if (away <= (found?.away ?? lineMarkerReach)) {
      found = { key: lineMarker.key, away }
    }
  }
  return found
}

// The line marker, station or shot the pointer is over, given where the pointer is, where each station is drawn and
// where each line marker is, in the order they are drawn, all in the drawing's units. A line marker within reach wins
// over a station within reach where the pointer is at least as near the line marker, so a line marker on a station
// wins and a station beside a line marker can still be reached, and over any shot, as it is drawn over them. A station
// within reach wins over any shot, so a station at the end of a shot can be picked out, and the nearest wins among
// several, so stacked stations can each be reached. Nothing within reach gives nothing.
export function pointerTarget(
  pointer: Point,
  points: Point[],
  lineMarkers: LineMarkerAt[] = [],
): SegmentMapTarget | undefined {
  const lineMarker = nearestLineMarker(pointer, lineMarkers)
  const stationDistances = points.map((point) => distance(pointer, point))
  const station = nearest(stationDistances, stationReach)
  if (
    lineMarker !== null &&
    (station === null || lineMarker.away <= stationDistances[station])
  ) {
    return { lineMarker: lineMarker.key }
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

// The station, shot or line marker a click or tap on the drawing picks, given what it is over (see pointerTarget) and whether
// it ends a drag of the drawing. A click that ends a drag picks nothing, wherever the drag let go, and so does one on
// nothing.
export function clickedTarget(
  target: SegmentMapTarget | undefined,
  endsDrag: boolean,
): SegmentMapTarget | null {
  return endsDrag || target === undefined ? null : target
}

// Whether two targets are the same station, shot or line marker, or both nothing.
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
    : 'lineMarker' in b && a.lineMarker === b.lineMarker
}

// Where a pointer event was on the page, in pixels.
export function pagePoint(event: { clientX: number; clientY: number }): Point {
  return { x: event.clientX, y: event.clientY }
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
