import { byTarget } from '../segments/map/pointerTarget'
import type { SegmentMapTarget } from '../segments/map/pointerTarget'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import { segmentLineMarkers, segmentUnsurveyedLines } from './segmentMarks'
import type { SegmentStation } from './segmentStation'
import type { SegmentTarget } from './segmentTarget'

// Every segment laid out, flattened into one list of positions, so that one viewport fits and pans and zooms the whole
// project map as one drawing: positions are every segment's in turn, and lines every segment's unsurveyed lines, each
// by its shot's place in that list, as positions[shot] and positions[shot + 1] are still its shot's stations.
// segmentLines are each segment's unsurveyed lines by its own shots (see segmentUnsurveyedLines). starts gives where
// each segment's stations start in the list, and stationAt finds the station at a place in it. targetAt finds what the
// pointer is over on its own segment, given a station or a shot by its place in the list, where a shot has the place of
// the station it runs from, or a line marker or an unsurveyed line by its key. stationOrShotPoints picks, from
// points given for the list, a segment's station's, or both ends' of its shot, and none for a segment not laid out.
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
  const stationAt = (index: number): SegmentStation | null => {
    const found = starts.findLastIndex((start) => start <= index)
    return found < 0 || index >= count
      ? null
      : { segment: laidOut[found].segment, station: index - starts[found] }
  }
  // The station or shot at a place in the list on its own segment, given what makes a target of its position along it.
  const placed = (
    index: number,
    target: (position: number) => SegmentMapTarget,
  ): SegmentTarget | null => {
    const at = stationAt(index)
    return at && { segment: at.segment, target: target(at.station) }
  }
  // The key's item on the segment that has it, given what gives a segment's items.
  const keyed = (
    itemsOf: (segment: ProjectMapSegment) => { key: string }[],
    key: string,
    target: SegmentMapTarget,
  ): SegmentTarget | null => {
    const found = laidOut.find(({ segment }) =>
      itemsOf(segment).some((item) => item.key === key),
    )
    return found ? { segment: found.segment, target } : null
  }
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
    stationAt,
    stationOrShotPoints: (
      points: Point[],
      segmentId: number,
      stationOrShot: SegmentMapHighlight,
    ) => {
      const index = laidOut.findIndex(({ segment }) => segment.id === segmentId)
      if (index < 0) {
        return []
      }
      const start = starts[index]
      return 'station' in stationOrShot
        ? [points[start + stationOrShot.station]]
        : points.slice(
            start + stationOrShot.shot,
            start + stationOrShot.shot + 2,
          )
    },
    targetAt: (target: SegmentMapTarget) =>
      byTarget<SegmentTarget | null>(target, {
        station: (index) => placed(index, (station) => ({ station })),
        shot: (index) => placed(index, (shot) => ({ shot })),
        lineMarker: (key) => keyed(segmentLineMarkers, key, target),
        unsurveyedLine: (key) => keyed(segmentUnsurveyedLines, key, target),
      }),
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
