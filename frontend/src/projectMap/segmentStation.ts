import type { ProjectMapSegment } from './api'

// A segment's station on the project map: the segment, and the station's position along it, counting from 0.
export type SegmentStation = { segment: ProjectMapSegment; station: number }
