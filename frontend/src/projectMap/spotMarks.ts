import type { ProjectMapSegment } from './api'
import type { ConnectedSpots } from './connectedSpots'

// How a segment's stations are drawn where a connected spot is drawn once (see MapSpot): readings are the segment's,
// each station with its spot's combined marks in place of its own, and drawnElsewhere the stations, by position along
// the segment, left to another segment to draw. A spot is drawn by its first station's segment, the lowest-numbered.
export function spotMarks(
  segment: ProjectMapSegment,
  spotOf: ConnectedSpots['spotOf'],
) {
  return {
    readings: {
      ...segment,
      stations: segment.stations.map((station) => ({
        ...station,
        ...station.combinedMarks,
      })),
    },
    drawnElsewhere: new Set(
      segment.stations.flatMap((_, station) =>
        spotOf({ segment, station }).stations[0].segment.id === segment.id
          ? []
          : [station],
      ),
    ),
  }
}
