import type { ProjectMapGroup } from './api'
import { spotLabel, stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import type { SegmentStation } from './segmentStation'

// Connecting under way: the spot "Connect to…" was chosen on, whose station the next one pressed is connected to.
// Not connecting is null.
export type Connecting = { from: MapSpot }

// A connection the surveyor has chosen, ready to send: the station pressed first, and the one pressed second.
export type ChosenConnection = { from: SegmentStation; to: SegmentStation }

// What the guide says while connecting, such as "Press the station that 1.4 connects to.".
export function connectingGuideText({ from }: Connecting) {
  return `Press the station that ${spotLabel(from)} connects to.`
}

// The segments whose stations can't be picked while connecting, by id: those of the group the first spot is in, every
// station of which is already connected to it. None while not connecting.
export function dimmedSegments(
  groups: ProjectMapGroup[],
  connecting: Connecting | null,
): Set<number> {
  const first = connecting?.from.stations[0].segment.id
  const group = groups.find(({ segments }) =>
    segments.some(({ id }) => id === first),
  )
  return new Set(group?.segments.map(({ id }) => id))
}

// The connection a press on a spot chooses while connecting: from the first spot's station to the spot's, the
// lower segment number's at each. Null for a spot in the first spot's group, which can't be picked.
export function chosenConnection(
  groups: ProjectMapGroup[],
  connecting: Connecting,
  to: MapSpot,
): ChosenConnection | null {
  const station = to.stations[0]
  return dimmedSegments(groups, connecting).has(station.segment.id)
    ? null
    : { from: connecting.from.stations[0], to: station }
}

// The stations' ids a chosen connection is sent with.
export function connectionRequest({ from, to }: ChosenConnection) {
  return { stationId: stationId(from), otherStationId: stationId(to) }
}
