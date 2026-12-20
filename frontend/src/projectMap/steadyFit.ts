import { useState } from 'react'
import type { Box } from '../segments/map/fitToBox'
import type { SegmentFit } from '../segments/map/segmentFit'
import type { Point } from '../segments/map/stationPositions'
import { fitWithUnsurveyedLines } from '../segments/map/unsurveyedLineFit'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'

// What a drawing was fitted to: its stations' positions, and the unsurveyed lines off their shots.
export type FittedDrawing = { positions: Point[]; lines: MapUnsurveyedLine[] }

// The positions fitted to the box with everything it was fitted to before kept in it as well (see
// fitWithUnsurveyedLines), and whether fitting the positions alone would draw them differently. Where the positions lie
// within what was kept, they are drawn where the kept fit draws them, so a station that hasn't moved hasn't moved on
// the screen either.
export function steadyFit(
  drawing: FittedDrawing,
  kept: FittedDrawing,
  box: Box,
): { points: Point[]; stale: boolean } {
  const { positions, lines } = drawing
  const count = positions.length
  const points = fitWithUnsurveyedLines(
    [...positions, ...kept.positions],
    [
      ...lines,
      ...kept.lines.map((line) => ({ ...line, shot: line.shot + count })),
    ],
    box,
  ).slice(0, count)
  const alone = fitWithUnsurveyedLines(positions, lines, box)
  return {
    points,
    stale: points.some(
      (point, index) =>
        point.x !== alone[index].x || point.y !== alone[index].y,
    ),
  }
}

// The project map's fit (see steadyFit), keeping what it was fitted to from when it opens until refit, so a group
// moving to meet another as they are connected never moves the view under the group that stays put. "Fit to view"
// fits it to the drawing as it is again.
export function useSteadyFit(drawing: FittedDrawing, box: Box): SegmentFit {
  const [kept, setKept] = useState(drawing)
  return {
    ...steadyFit(drawing, kept, box),
    refit: () => setKept(drawing),
  }
}
