import type { Point } from '../segments/map/stationPositions'
import type { LaidOutSegment } from './groupLayout'
import { segmentUnsurveyedLines } from './segmentMarks'
import type { SegmentStation } from './segmentStation'

// Every segment laid out, flattened into one list of positions, so that one viewport fits and pans and zooms the whole
// project map as one drawing: positions are every segment's in turn, and lines every segment's unsurveyed lines, each
// by its shot's place in that list, as positions[shot] and positions[shot + 1] are still its shot's stations.
// segmentLines are each segment's unsurveyed lines by its own shots (see segmentUnsurveyedLines). starts gives where
// each segment's stations start in the list, and stationAt finds the station at a place in it.
export function wholeDrawing(laidOut: LaidOutSegment[]) {
  const starts: number[] = []
  let count = 0
  for (const { positions } of laidOut) {
    starts.push(count)
    count += positions.length
  }
  const segmentLines = laidOut.map(({ segment }) =>
    segmentUnsurveyedLines(segment),
  )
  return {
    positions: laidOut.flatMap(({ positions }) => positions),
    lines: segmentLines.flatMap((lines, index) =>
      lines.map((line) => ({
        ...line,
        shot: line.shot + starts[index],
      })),
    ),
    segmentLines,
    starts,
    stationAt: (index: number): SegmentStation | null => {
      const found = starts.findLastIndex((start) => start <= index)
      return found < 0 || index >= count
        ? null
        : { segment: laidOut[found].segment, station: index - starts[found] }
    },
  }
}

// Each segment's part of the points drawn for the list of positions wholeDrawing gives.
export function segmentPoints(
  points: Point[],
  laidOut: LaidOutSegment[],
  starts: number[],
) {
  return laidOut.map(({ positions }, index) =>
    points.slice(starts[index], starts[index] + positions.length),
  )
}
