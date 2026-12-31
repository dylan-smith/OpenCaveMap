import type { ProjectMap, ProjectMapMarks } from './api'
import { stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'

// The marks to store for the point a station of the map is at, by the station's id: the point's marks with a change
// made to them. A station the map doesn't have has none, and the API refuses it.
export function changedMarks(
  map: ProjectMap,
  id: number,
  change: Partial<ProjectMapMarks>,
): ProjectMapMarks {
  const station = map.groups
    .flatMap(({ segments }) => segments)
    .flatMap(({ stations }) => stations)
    .find((item) => item.id === id)
  return {
    openWater: false,
    stationType: 'none',
    ...station?.combinedMarks,
    ...change,
  }
}

// The map with a change made to a spot's marks, as the API stores it: the same marks, whole, for every station there,
// and so for the spot.
export function markPoint(
  map: ProjectMap,
  spot: MapSpot,
  change: Partial<ProjectMapMarks>,
): ProjectMap {
  const ids = new Set(spot.stations.map(stationId))
  const marks = changedMarks(map, stationId(spot.stations[0]), change)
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
