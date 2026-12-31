import { distance, distanceToShot } from './shotFraction'
import type { Point } from './stationPositions'

// Each kind of thing the pointer can be over on a segment map, with what names one: a station or a shot by its
// position along the segment, and a line marker or an unsurveyed line by the key it was given with (see MapLineMarker
// and MapUnsurveyedLine). A new kind is added here, and the type checker then asks for it wherever targets are told
// apart (see byTarget).
type SegmentMapTargets = {
  station: number
  shot: number
  lineMarker: string
  unsurveyedLine: string
}

type TargetKind = keyof SegmentMapTargets

// What the pointer is over on a segment map: one of the kinds above, as an object with that one key, such as
// { shot: 1 } or { lineMarker: 'line-marker-3' }.
export type SegmentMapTarget = {
  [K in TargetKind]: Pick<SegmentMapTargets, K>
}[TargetKind]

// What a click or tap can pick on a segment map: any target, or the drawing's empty space, { empty: true }.
type ClickedTargets = SegmentMapTargets & { empty: true }

export type ClickedTarget = {
  [K in keyof ClickedTargets]: Pick<ClickedTargets, K>
}[keyof ClickedTargets]

// What is done with a target of each kind, given what names it.
export type ByTarget<R> = {
  [K in TargetKind]: (value: SegmentMapTargets[K]) => R
}

// What is done with what a click picks, of each kind, the empty space included.
type ByClickedTarget<R> = {
  [K in keyof ClickedTargets]: (value: ClickedTargets[K]) => R
}

// The kind of a target (see SegmentMapTarget), or of what a click picks.
function targetKind(target: ClickedTarget) {
  return Object.keys(target)[0]
}

// What the handler for a target's kind gives for what names it, for a target or for what a click picks.
export function byTarget<R>(target: SegmentMapTarget, handlers: ByTarget<R>): R
export function byTarget<R>(
  target: ClickedTarget,
  handlers: ByClickedTarget<R>,
): R
export function byTarget<R>(
  target: ClickedTarget,
  handlers: Record<string, (value: never) => R>,
): R {
  const kind = targetKind(target)
  const handler = handlers[kind] as (value: unknown) => R
  return handler((target as Record<string, unknown>)[kind])
}

// A line marker, by its key, where it is drawn.
export type LineMarkerAt = Point & { key: string }

// An unsurveyed line, by its key, where its stub is drawn, from its start to its far end.
export type UnsurveyedLineAt = { key: string; start: Point; end: Point }

// A label drawn beside a station, as a T's "T" is, by the station's position along the segment, where its middle is.
export type StationLabelAt = Point & { station: number }

// How far from a station's or a line marker's centre, and from a shot's or an unsurveyed line's stub, the pointer is
// over it, in the drawing's units. Each is wider than what is drawn, so a small dot, line marker or thin line is easy to
// point at, or touch.
export const stationReach = 12
export const lineMarkerReach = 12
export const shotReach = 8
export const unsurveyedLineReach = 8

// What the pointer can be over on a drawing besides its stations and shots, in the order drawn, with the labels beside
// its stations. segmentStarts is where each segment's stations start among the points, on a drawing of several.
type PointerItems = {
  lineMarkers?: LineMarkerAt[]
  unsurveyedLines?: UnsurveyedLineAt[]
  stationLabels?: StationLabelAt[]
  segmentStarts?: number[]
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

// The key of the item nearest the pointer within reach, by how far away each is, with how far it is, or null where none
// is. Of items as near as each other, as two line markers at one spot are, the last given wins, as it is drawn on top.
function nearestKeyed<T extends { key: string }>(
  items: T[],
  away: (item: T) => number,
  reach: number,
) {
  let found: { key: string; away: number } | null = null
  for (const item of items) {
    const distanceAway = away(item)
    if (distanceAway <= (found?.away ?? reach)) {
      found = { key: item.key, away: distanceAway }
    }
  }
  return found
}

// The line marker, unsurveyed line, station or shot the pointer is over, given where the pointer is, where each
// station is drawn, and where each line marker and each unsurveyed line's stub is, in the order they are drawn, all in
// the drawing's units. Of a line marker and an unsurveyed line both within reach, the one nearer the pointer is the
// only one left, and the line marker where they are as near, as it is drawn on top. An unsurveyed line left wins over
// any station or shot. A line marker left wins over a station within reach where the pointer is at least as near the line marker,
// so a line marker on a station wins and a station beside a line marker can still be reached, and over any shot, as it
// is drawn over them. A station within reach wins over any shot, so a station at the end of a shot can be picked out,
// and the nearest wins among several, so stacked stations can each be reached. A label beside a station is part of it:
// the pointer within reach of the label's middle is as near the station as it is to the label. Nothing within reach
// gives nothing. On a drawing of several segments, points are every segment's stations in turn, and segmentStarts where
// each segment's start among them, as no shot runs from the last station of one to the first of the next.
export function pointerTarget(
  pointer: Point,
  points: Point[],
  {
    lineMarkers = [],
    unsurveyedLines = [],
    stationLabels = [],
    segmentStarts = [],
  }: PointerItems = {},
): SegmentMapTarget | undefined {
  const lineMarker = nearestKeyed(
    lineMarkers,
    (at) => distance(pointer, at),
    lineMarkerReach,
  )
  const line = nearestKeyed(
    unsurveyedLines,
    ({ start, end }) => distanceToShot(pointer, start, end),
    unsurveyedLineReach,
  )
  if (line !== null && (lineMarker === null || line.away < lineMarker.away)) {
    return { unsurveyedLine: line.key }
  }
  const stationDistances = points.map((point, index) =>
    Math.min(
      distance(pointer, point),
      ...stationLabels
        .filter(({ station }) => station === index)
        .map((label) => distance(pointer, label)),
    ),
  )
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
      .map((to, index) =>
        segmentStarts.includes(index + 1)
          ? Infinity
          : distanceToShot(pointer, points[index], to),
      ),
    shotReach,
  )
  return shot === null ? undefined : { shot }
}

// Whether a pointer of this type hovers. A mouse or pen rests over what it points at, but a touch has nothing resting
// on the screen between taps, so it hovers over nothing.
export function hovers(pointerType: string) {
  return pointerType !== 'touch'
}

// What a click or tap on the drawing picks, given what it is over (see pointerTarget) and whether it ends a drag of the
// drawing: what it is over, or the drawing's empty space for one over nothing (see ClickedTarget). A click that ends a
// drag picks nothing, wherever the drag let go.
export function clickedTarget(
  target: SegmentMapTarget | undefined,
  endsDrag: boolean,
): ClickedTarget | null {
  if (endsDrag) {
    return null
  }
  return target ?? { empty: true }
}

// Whether two targets are the same one, of the same kind, or both nothing.
export function sameTarget(
  a: SegmentMapTarget | undefined,
  b: SegmentMapTarget | undefined,
) {
  if (a === undefined || b === undefined) {
    return a === b
  }
  const kind = targetKind(a)
  return (
    kind === targetKind(b) &&
    (a as Record<string, unknown>)[kind] ===
      (b as Record<string, unknown>)[kind]
  )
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
