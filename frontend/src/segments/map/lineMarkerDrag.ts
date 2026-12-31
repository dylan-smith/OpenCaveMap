import { nearestPoint } from './nearestPoint'
import type { LineMarkerAt } from './pointerTarget'
import type { Point } from './stationPositions'

// Where a dragged line marker goes: shot, the shot's index along the segment counting from 0, or on a drawing of several
// segments its place among every segment's (see nearestPoint), and position, the fraction along that shot (see
// shotFraction).
export type LineMarkerDrop = { shot: number; position: number }

// Where a line marker was as a drag took it: its shot and position, and order, its place among the line markers on its
// shot, counting from 0.
export type LineMarkerStart = LineMarkerDrop & { order: number }

// What a drag of a line marker reports: moved for each move, onto a shot, with where the drag took it from. A drag
// cancelled after the line marker has moved reports a move back to where it started. A drag that ends as its pointer is
// lifted keeps the last move, and reports it again as dropped, for a map that saves it then.
export type LineMarkerMoves = {
  moved: (
    lineMarker: string,
    drop: LineMarkerDrop,
    start: LineMarkerStart,
  ) => void
  dropped?: (
    lineMarker: string,
    drop: LineMarkerDrop,
    start: LineMarkerStart,
  ) => void
}

// A line marker a drag can take: its key, where it is drawn, and where it is on the segment.
export type DraggableLineMarker = LineMarkerAt & { start: LineMarkerStart }

// A line marker a press has taken: its key, where it was, and how far its centre was from the pointer, in the
// drawing's units.
export type LineMarkerGrab = {
  lineMarker: string
  start: LineMarkerStart
  offset: Point
}

// Where a line marker dragged to a point goes, given where each station is drawn, both in the drawing's units: the
// point on the surveyed line nearest it (see nearestPoint). So near a station two shots share, the line marker is on
// whichever of them the point is nearer. Null where no shot is drawn.
function lineMarkerDrop(
  point: Point,
  points: Point[],
  segmentStarts?: number[],
): LineMarkerDrop | null {
  const nearest = nearestPoint(point, points, segmentStarts)
  return nearest && { shot: nearest.shot, position: nearest.position }
}

// What a press on a line marker takes, given where the pointer is: the line marker, with how far its centre is from the
// pointer.
export function lineMarkerGrab(
  pointer: Point,
  lineMarker: DraggableLineMarker,
): LineMarkerGrab {
  return {
    lineMarker: lineMarker.key,
    start: lineMarker.start,
    offset: { x: lineMarker.x - pointer.x, y: lineMarker.y - pointer.y },
  }
}

// Where a drag of a line marker drops it with the pointer at a point: where its centre would be, kept as far from the
// pointer as it was when taken (see lineMarkerDrop), so it moves by what the pointer moved. segmentStarts is for a
// drawing of several segments (see nearestPoint).
export function lineMarkerDragged(
  { offset }: LineMarkerGrab,
  pointer: Point,
  points: Point[],
  segmentStarts?: number[],
): LineMarkerDrop | null {
  return lineMarkerDrop(
    { x: pointer.x + offset.x, y: pointer.y + offset.y },
    points,
    segmentStarts,
  )
}
