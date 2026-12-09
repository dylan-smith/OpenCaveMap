import type { Point } from './stationPositions'

// A station's label on a segment map, and the station's position in the box it is drawn beside.
export type StationLabel = { text: string; at: Point }

// A character's width, a line's height and the space kept clear between labels side by side, as shares of the font
// size. Labels are digits and a dot, which are about this wide.
const characterWidth = 0.6
const lineHeight = 1.2
const gap = 0.2

// The labels to draw beside the stations at these positions in the box: the glossary's labels, the segment's number
// and the station's position from 0 (3.0, 3.1). Each label sits at the same place beside its station, so two overlap
// when their stations are closer across than the left one's label is wide with a gap after it, and closer up or down
// than a line is high.
// The first and last stations keep their labels, and each station between keeps its own when it overlaps none kept so
// far, so where stations crowd, labels are thinned and none overlap.
export function stationLabels(
  points: Point[],
  segmentNumber: number,
  fontSize: number,
): StationLabel[] {
  const labels = points.map((at, index) => ({
    text: `${segmentNumber}.${index}`,
    at,
  }))
  const overlap = (a: StationLabel, b: StationLabel) =>
    a.at.x < b.at.x + width(b, fontSize) &&
    b.at.x < a.at.x + width(a, fontSize) &&
    Math.abs(a.at.y - b.at.y) < fontSize * lineHeight
  const kept = labels.filter(
    (_, index) => index === 0 || index === labels.length - 1,
  )
  for (const label of labels.slice(1, -1)) {
    if (!kept.some((other) => overlap(label, other))) {
      kept.push(label)
    }
  }
  return labels.filter((label) => kept.includes(label))
}

function width(label: StationLabel, fontSize: number) {
  return (label.text.length * characterWidth + gap) * fontSize
}
