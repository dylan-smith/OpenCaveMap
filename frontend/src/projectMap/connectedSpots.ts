import { stationNumberAt } from '../segments/stationLabel'
import type { ProjectMapConnection, ProjectMapSegment } from './api'
import type { SegmentStation } from './segmentStation'

// A spot of the project map, which is one point in the cave, not a place in the drawing: the stations at it, lower
// segment number first, of which there are several where stations are connected and one anywhere else. It is drawn as
// one station.
export type MapSpot = { stations: SegmentStation[] }

// Gives the spot a station is at.
export type SpotOf = (station: SegmentStation) => MapSpot

// The spots the connections make among a project map's segments (see connectedSpots).
export type ConnectedSpots = {
  connected: MapSpot[]
  spotOf: SpotOf
}

// A segment's station's number, such as "1.4".
export function stationNumber({ segment, station }: SegmentStation) {
  return stationNumberAt(segment.number, station)
}

// A spot's label: every station at it, lower segment number first, separated by " / ", such as "1.4 / 2.0".
export function spotLabel(spot: MapSpot) {
  return spot.stations.map(stationNumber).join(' / ')
}

// The id of a segment's station.
export function stationId({ segment, station }: SegmentStation) {
  return segment.stations[station].id
}

// The spots the connections make among the segments' stations: connected lists every spot where two stations or more
// are connected, and spotOf gives the spot a station is at, which is a spot of its own when it has no connection. A
// connection naming a station that isn't among the segments is ignored.
export function connectedSpots(
  segments: ProjectMapSegment[],
  connections: ProjectMapConnection[],
): ConnectedSpots {
  const byId = new Map<number, SegmentStation>(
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
  const atRoot = new Map<number, SegmentStation[]>()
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
    connected.flatMap((spot) =>
      spot.stations.map((station) => [stationId(station), spot]),
    ),
  )
  return {
    connected,
    spotOf: (station) =>
      byStation.get(stationId(station)) ?? { stations: [station] },
  }
}

// Whether a station stands for its spot, which is drawn and listed once, by its first station.
export function standsForSpot(station: SegmentStation, spotOf: SpotOf) {
  return stationId(spotOf(station).stations[0]) === stationId(station)
}

// Every spot of the segments once, in the order of their stations, where its first station comes: keyed by that
// station's id, with the spot's label, that station, which stands for the spot, and whether it is dimmed, which it is
// when that station's segment's id is among dimmed.
export function stationSpots(
  segments: ProjectMapSegment[],
  spotOf: SpotOf,
  dimmed: Set<number>,
) {
  return segments.flatMap((segment) =>
    segment.stations.flatMap((_, station) => {
      const at = { segment, station }
      return standsForSpot(at, spotOf)
        ? [
            {
              key: stationId(at),
              label: spotLabel(spotOf(at)),
              station: at,
              dimmed: dimmed.has(segment.id),
            },
          ]
        : []
    }),
  )
}
