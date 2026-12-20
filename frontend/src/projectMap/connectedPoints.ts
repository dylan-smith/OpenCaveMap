import type { ProjectMapConnection, ProjectMapSegment } from './api'
import type { MapStation } from './runOfSegments'

// A point of the project map: the stations at it, lower segment number first, of which there are several where
// connections connect them and one anywhere else. It is drawn as one station.
export type MapPoint = { stations: MapStation[] }

// A station's label, such as "1.4".
function stationLabel({ segment, station }: MapStation) {
  return `${segment.number}.${station}`
}

// A point's label: every station at it, lower segment number first, separated by " / ", such as "1.4 / 2.0".
export function pointLabel(point: MapPoint) {
  return point.stations.map(stationLabel).join(' / ')
}

// The id of the station a map station is.
export function stationId({ segment, station }: MapStation) {
  return segment.stations[station].id
}

// The points the connections make among the segments' stations: connected lists every point where connections connect
// two stations or more, and pointOf gives the point a station is at, which is a point of its own when it has no
// connection. A connection naming a station that isn't among the segments is ignored.
export function connectedPoints(
  segments: ProjectMapSegment[],
  connections: ProjectMapConnection[],
) {
  const byId = new Map<number, MapStation>(
    segments.flatMap((segment) =>
      segment.stations.map(({ id }, station) => [id, { segment, station }]),
    ),
  )
  const parent = new Map<number, number>()
  const root = (id: number): number => {
    const above = parent.get(id)
    return above === undefined ? id : root(above)
  }
  const involved = new Set<number>()
  for (const { stationId: one, otherStationId: other } of connections) {
    if (byId.has(one) && byId.has(other)) {
      involved.add(one).add(other)
      if (root(one) !== root(other)) {
        parent.set(root(other), root(one))
      }
    }
  }
  const atRoot = new Map<number, MapStation[]>()
  for (const id of involved) {
    const station = byId.get(id)
    if (station !== undefined) {
      atRoot.set(root(id), [...(atRoot.get(root(id)) ?? []), station])
    }
  }
  const connected = [...atRoot.values()].map((stations) => ({
    stations: stations.sort(
      (one, other) =>
        one.segment.number - other.segment.number ||
        one.station - other.station,
    ),
  }))
  const byStation = new Map(
    connected.flatMap((point) =>
      point.stations.map((station) => [stationId(station), point]),
    ),
  )
  return {
    connected,
    pointOf: (station: MapStation): MapPoint =>
      byStation.get(stationId(station)) ?? { stations: [station] },
  }
}

// Every point of the segments once, in the order of their stations, where its first station comes: keyed by that
// station's id, with the point's label, that station, which stands for the point, and whether it is dimmed, which it is
// when that station's segment's id is among dimmed.
export function stationPoints(
  segments: ProjectMapSegment[],
  pointOf: (station: MapStation) => MapPoint,
  dimmed: Set<number>,
) {
  return segments.flatMap((segment) =>
    segment.stations.flatMap((_, station) => {
      const point = pointOf({ segment, station })
      const first = point.stations[0]
      return first.segment.id === segment.id && first.station === station
        ? [
            {
              key: stationId(first),
              label: pointLabel(point),
              station: first,
              dimmed: dimmed.has(segment.id),
            },
          ]
        : []
    }),
  )
}
