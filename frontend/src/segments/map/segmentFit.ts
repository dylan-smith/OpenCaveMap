import { useState } from 'react'
import type { Box } from './fitToBox'
import type { Point } from './stationPositions'
import { fitWithUnsurveyedLines } from './unsurveyedLineFit'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'

// A segment map's fitted positions (see fitWithUnsurveyedLines), and on one that pans and zooms, whether the lines have
// changed since it was fitted, so fitting again would change the fitted view, and refit, which fits it to them again.
export type SegmentFit = { points: Point[]; stale: boolean; refit: () => void }

// Whether two lists of points are the same points in the same order.
export function samePoints(one: Point[], other: Point[]) {
  return (
    one.length === other.length &&
    one.every(
      (point, index) =>
        point.x === other[index].x && point.y === other[index].y,
    )
  )
}

// The positions fitted to the box with the unsurveyed lines in it. A segment map that pans and zooms is fitted to the
// lines it kept, and is stale where the lines it is given would fit it differently. One that doesn't is fitted to the
// lines it is given, and never stale. Either is fitted to the stations as they are.
export function segmentFit(
  positions: Point[],
  kept: MapUnsurveyedLine[],
  lines: MapUnsurveyedLine[],
  box: Box,
  zoomable: boolean,
): { points: Point[]; stale: boolean } {
  const current = fitWithUnsurveyedLines(positions, lines, box)
  if (!zoomable) {
    return { points: current, stale: false }
  }
  const points = fitWithUnsurveyedLines(positions, kept, box)
  return { points, stale: !samePoints(points, current) }
}

// A segment map's fit (see segmentFit), keeping the lines it was fitted to from when it opens until refit, so placing,
// moving or re-aiming one never moves the view under the pointer.
export function useSegmentFit(
  positions: Point[],
  lines: MapUnsurveyedLine[],
  box: Box,
  zoomable: boolean,
): SegmentFit {
  const [kept, setKept] = useState(lines)
  return {
    ...segmentFit(positions, kept, lines, box, zoomable),
    refit: () => setKept(lines),
  }
}
