import { stationLabelText } from '../labels'
import type { Point } from './stationPositions'

// The box labels are drawn in, their font size, and how far a label's corner is set from its station, all in the box's
// units.
export type LabelSpace = {
  width: number
  height: number
  fontSize: number
  offset: number
}

// A label as it is drawn: its text, and where its baseline starts (anchor start) or ends (anchor end).
export type StationLabel = {
  text: string
  x: number
  y: number
  anchor: 'start' | 'end'
}

// A character's width, a line's height and the space kept clear after a label, as shares of the font size. Labels are
// digits and a dot, which are about this wide.
const characterWidth = 0.6
const lineHeight = 1.2
const gap = 0.2

type Placed = StationLabel & {
  left: number
  right: number
  top: number
  bottom: number
}

// The labels to draw beside the stations at these positions in the box: the glossary's labels (3.0, 3.1). A label
// sits above its station and to the right, or to the left where it would run past the box's east edge. The first and
// last stations keep their labels, and when the last's would overlap the first's, as where a segment ends near where
// it began, it goes on the station's other side or below it. Each station between keeps its label when it overlaps
// none kept so far, so where stations crowd, labels are thinned and none overlap.
export function stationLabels(
  points: Point[],
  segmentNumber: number,
  space: LabelSpace,
): StationLabel[] {
  const kept = new Map<number, Placed>()
  const clear = (label: Placed) =>
    inside(label, space) &&
    [...kept.values()].every((other) => !overlap(label, other))
  const options = (index: number) =>
    placements(stationLabelText(segmentNumber, index), points[index], space)
  const ends = new Set(points.length > 0 ? [0, points.length - 1] : [])
  for (const index of ends) {
    kept.set(index, options(index).find(clear) ?? options(index)[0])
  }
  for (let index = 1; index < points.length - 1; index++) {
    const [label] = options(index)
    if (clear(label)) {
      kept.set(index, label)
    }
  }
  return [...kept.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, { text, x, y, anchor }]) => ({ text, x, y, anchor }))
}

// Where a label can go, best first: above its station on the side it fits, above on the other side, then below on
// each side.
function placements(text: string, at: Point, space: LabelSpace): Placed[] {
  const width = (text.length * characterWidth + gap) * space.fontSize
  const height = lineHeight * space.fontSize
  const right = { anchor: 'start' as const, x: at.x + space.offset }
  const left = { anchor: 'end' as const, x: at.x - space.offset }
  const sides = right.x + width <= space.width ? [right, left] : [left, right]
  const above = at.y - space.offset
  const below = at.y + space.offset + height
  return [above, below].flatMap((y) =>
    sides.map(({ anchor, x }) => ({
      text,
      x,
      y,
      anchor,
      left: anchor === 'start' ? x : x - width,
      right: anchor === 'start' ? x + width : x,
      top: y - height,
      bottom: y,
    })),
  )
}

function overlap(a: Placed, b: Placed) {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}

function inside(label: Placed, space: LabelSpace) {
  return (
    label.left >= 0 &&
    label.right <= space.width &&
    label.top >= 0 &&
    label.bottom <= space.height
  )
}
