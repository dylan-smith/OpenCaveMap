import type { ProjectMap, ProjectMapMarks } from './api'
import { stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'

// The map with a spot's marks set, as the API stores them: the same marks for every station there, and so for the spot.
export function markPoint(
  map: ProjectMap,
  spot: MapSpot,
  marks: ProjectMapMarks,
): ProjectMap {
  const ids = new Set(spot.stations.map(stationId))
  return {
    ...map,
    groups: map.groups.map(({ segments }) => ({
      segments: segments.map((segment) => ({
        ...segment,
        stations: segment.stations.map((station) =>
          ids.has(station.id)
            ? { ...station, ...marks, combinedMarks: marks }
            : station,
        ),
      })),
    })),
  }
}
