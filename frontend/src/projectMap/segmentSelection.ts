import type { UnitSystem } from '../projects/api'
import type { ProjectMapGroup, ProjectMapSegment } from './api'

// What the list beside the drawing shows: the project's segments in number order, the one selected, and the unit system
// their readings are in.
export type SegmentSelection = {
  segments: ProjectMapSegment[]
  selected: ProjectMapSegment
  unitSystem: UnitSystem
}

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
