import { useState } from 'react'
import type { Box } from '../segments/map/fitToBox'
import type { SegmentFit } from '../segments/map/segmentFit'
import type { Point } from '../segments/map/stationPositions'
import { fitWithUnsurveyedLines } from '../segments/map/unsurveyedLineFit'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'

// What a drawing was fitted to: its stations' positions, and the unsurveyed lines off their shots.
export type FittedDrawing = { positions: Point[]; lines: MapUnsurveyedLine[] }

function samePoints(one: Point[], other: Point[]) {
  return (
    one.length === other.length &&
    one.every(
      (point, index) =>
        point.x === other[index].x && point.y === other[index].y,
    )
  )
}

// How a fit draws positions: their scale, and where it draws the origin, with y running down. Positions all in one
// place have no scale, as fitToBox draws them.
function fitTransform(positions: Point[], fitted: Point[]) {
  let scale = 0
  for (let index = 1; index < positions.length; index++) {
    const apart = Math.hypot(
      positions[index].x - positions[0].x,
      positions[index].y - positions[0].y,
    )
    if (apart > 0) {
      scale =
        Math.hypot(
          fitted[index].x - fitted[0].x,
          fitted[index].y - fitted[0].y,
        ) / apart
      break
    }
  }
  const origin =
    positions.length === 0
      ? { x: 0, y: 0 }
      : {
          x: fitted[0].x - positions[0].x * scale,
          y: fitted[0].y + positions[0].y * scale,
        }
  return { scale, origin }
}

// The positions drawn as the fit of what was kept draws them (see fitWithUnsurveyedLines), and whether fitting the
// positions as they are would draw them differently. While they are what was kept, they are fitted with the unsurveyed
// lines that were kept, as a segment map keeps them (see segmentFit). Once they have changed, each is drawn at the
// kept fit's scale and place, so a station that hasn't moved hasn't moved on the screen either, though one that moved
// may now be past the drawing's edge until it is fitted again.
export function steadyFit(
  drawing: FittedDrawing,
  kept: FittedDrawing,
  box: Box,
): { points: Point[]; stale: boolean } {
  const { positions, lines } = drawing
  const alone = fitWithUnsurveyedLines(positions, lines, box)
  if (samePoints(positions, kept.positions)) {
    const points = fitWithUnsurveyedLines(positions, kept.lines, box)
    return { points, stale: !samePoints(points, alone) }
  }
  const { scale, origin } = fitTransform(
    kept.positions,
    fitWithUnsurveyedLines(kept.positions, kept.lines, box),
  )
  const points = positions.map(({ x, y }) => ({
    x: origin.x + x * scale,
    y: origin.y - y * scale,
  }))
  return { points, stale: !samePoints(points, alone) }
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
