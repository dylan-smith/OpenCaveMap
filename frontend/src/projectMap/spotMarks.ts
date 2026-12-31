import { placedStationLabels } from '../segments/map/stationLabel'
import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapSegment } from './api'
import { standsForSpot } from './connectedSpots'
import type { ConnectedSpots } from './connectedSpots'

// How a segment's stations are drawn where a connected spot is drawn once (see MapSpot): readings are the segment's,
// each station with its spot's combined marks in place of its own, and drawnElsewhere the stations, by position along
// the segment, left to another segment to draw. A spot is drawn by its first station's segment, the lowest-numbered (see
// standsForSpot).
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
        standsForSpot({ segment, station }, spotOf) ? [] : [station],
      ),
    ),
  }
}

// The labels beside the stations a segment draws, given its stations' marks (see spotMarks), where each is drawn, and
// the one highlighted, if any.
export function spotStationLabels(
  points: Point[],
  { readings, drawnElsewhere }: ReturnType<typeof spotMarks>,
  highlightedStation: number | null,
) {
  return placedStationLabels(points, readings, highlightedStation).filter(
    ({ station }) => !drawnElsewhere.has(station),
  )
}
