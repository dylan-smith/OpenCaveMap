import type { MapLineMarker } from '../segments/map/lineMarkerPlace'
import type { Point } from '../segments/map/stationPositions'
import type { MapUnsurveyedLine } from '../segments/map/unsurveyedLinePlace'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'

// A segment's station on the project map: the segment, and the station's position along it, counting from 0.
export type SegmentStation = { segment: ProjectMapSegment; station: number }

// A segment's line markers as a segment map draws them.
export function segmentLineMarkers(
  segment: ProjectMapSegment,
): MapLineMarker[] {
  return segment.shots.flatMap((shot, index) =>
    shot.lineMarkers.map(({ id, position, type, direction, color }) => ({
      key: `line-marker-${id}`,
      shot: index,
      position,
      type,
      direction,
      color,
    })),
  )
}

// A segment's unsurveyed lines as a segment map draws them, their offset distances in metres, as its positions are.
function segmentUnsurveyedLines(
  segment: ProjectMapSegment,
): MapUnsurveyedLine[] {
  return segment.shots.flatMap((shot, index) =>
    shot.unsurveyedLines.map(({ id, ...placement }) => ({
      key: `unsurveyed-line-${id}`,
      shot: index,
      ...placement,
    })),
  )
}

// The segments laid out as one run of positions, for the project map to fit and pan and zoom as one drawing:
// positions are every segment's in turn, and lines every segment's unsurveyed lines, each by its shot's place in that
// run, as positions[shot] and positions[shot + 1] are still its shot's stations. segmentLines are each segment's
// unsurveyed lines by its own shots (see segmentUnsurveyedLines). starts gives where each segment's
// stations start in the run, and stationAt finds the station at a place in it.
export function runOfSegments(laidOut: LaidOutSegment[]) {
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

// Each segment's part of points drawn for the run of positions runOfSegments gives.
export function segmentPoints(
  points: Point[],
  laidOut: LaidOutSegment[],
  starts: number[],
) {
  return laidOut.map(({ positions }, index) =>
    points.slice(starts[index], starts[index] + positions.length),
  )
}
