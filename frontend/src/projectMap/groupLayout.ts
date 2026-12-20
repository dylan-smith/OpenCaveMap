import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapGroup, ProjectMapSegment } from './api'

// A segment where the project map lays it out: each station's position seen from above, x east and y north, in metres.
export type LaidOutSegment = { segment: ProjectMapSegment; positions: Point[] }

// The gap between two groups, as a fraction of the largest width or height of any group, and the least it is, in
// metres, so groups that are each a single point are still apart.
const gapFraction = 0.25
const leastGap = 5

function lowestNumber(group: ProjectMapGroup) {
  return Math.min(...group.segments.map((segment) => segment.number))
}

function groupPositions(group: ProjectMapGroup) {
  return group.segments.map((segment) =>
    segment.stations.map(({ east, north }) => ({ x: east, y: north })),
  )
}

function bounds(points: Point[]) {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.max(...ys),
    bottom: Math.min(...ys),
  }
}

// A station the layout keeps in place, by its id, and where it is laid out, in metres, x east and y north.
export type LayoutAnchor = { stationId: number; at: Point }

// Where a station is laid out, by its id, or null when it isn't.
export function laidOutAt(
  laidOut: LaidOutSegment[],
  stationId: number,
): Point | null {
  for (const { segment, positions } of laidOut) {
    const index = segment.stations.findIndex(({ id }) => id === stationId)
    if (index >= 0) {
      return positions[index]
    }
  }
  return null
}

// Where the project map lays out each segment of the groups: the groups in a row from west to east, ordered by the
// lowest segment number in each, their northernmost stations in line, with a gap between them (see gapFraction). A
// group keeps its stations' positions within it. With an anchor, the whole row is moved so the anchor's station is
// where the anchor says, which is how a group stays put on the screen as another joins it. It is worked out each time,
// never stored, and expected to change.
export function layOutGroups(
  groups: ProjectMapGroup[],
  anchor: LayoutAnchor | null = null,
): LaidOutSegment[] {
  const row = layOutRow(groups)
  const from = anchor && laidOutAt(row, anchor.stationId)
  if (anchor === null || from === null) {
    return row
  }
  const shift = { x: anchor.at.x - from.x, y: anchor.at.y - from.y }
  return row.map(({ segment, positions }) => ({
    segment,
    positions: positions.map(({ x, y }) => ({
      x: x + shift.x,
      y: y + shift.y,
    })),
  }))
}

function layOutRow(groups: ProjectMapGroup[]): LaidOutSegment[] {
  // A saved segment has at least one station, so every group has bounds.
  const placed = [...groups]
    .sort((one, other) => lowestNumber(one) - lowestNumber(other))
    .map((group) => {
      const positions = groupPositions(group)
      return { group, positions, bounds: bounds(positions.flat()) }
    })
  const largest = Math.max(
    0,
    ...placed.map(({ bounds: { left, right, top, bottom } }) =>
      Math.max(right - left, top - bottom),
    ),
  )
  const gap = Math.max(leastGap, largest * gapFraction)
  let west = 0
  return placed.flatMap(
    ({ group, positions, bounds: { left, right, top } }) => {
      const shift = { x: west - left, y: -top }
      west += right - left + gap
      return group.segments.map((segment, index) => ({
        segment,
        positions: positions[index].map(({ x, y }) => ({
          x: x + shift.x,
          y: y + shift.y,
        })),
      }))
    },
  )
}
