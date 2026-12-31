import type { ProjectMapGroup, ProjectMapSegment } from './api'

// Every segment of the groups, in segment number order.
export function segmentsInOrder(
  groups: ProjectMapGroup[],
): ProjectMapSegment[] {
  return groups
    .flatMap(({ segments }) => segments)
    .sort((one, other) => one.number - other.number)
}

// The segment selected among the segments, which are in number order: the one with the id, or the lowest-numbered when
// none has been chosen or the one chosen has gone. There is always one, unless there are no segments.
export function selectedSegment(
  segments: ProjectMapSegment[],
  id: number | null,
): ProjectMapSegment | null {
  return segments.find((segment) => segment.id === id) ?? segments.at(0) ?? null
}
