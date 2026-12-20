import type { ProjectMapGroup } from './api'
import { pointLabel, stationId } from './connectedPoints'
import type { MapPoint } from './connectedPoints'
import type { MapStation } from './runOfSegments'

// Connecting under way: the point "Connect to…" was chosen on, whose station the next one pressed is connected to.
// Not connecting is null.
export type Connecting = { from: MapPoint }

// A connection the surveyor has chosen, ready to send: the station pressed first, and the one pressed second.
export type ChosenConnection = { from: MapStation; to: MapStation }

// What the guide says while connecting, such as "Press the station that 1.4 connects to.".
export function connectingGuideText({ from }: Connecting) {
  return `Press the station that ${pointLabel(from)} connects to.`
}

// The segments whose stations can't be picked while connecting, by id: those of the group the first point is in, every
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

// The connection a press on a point chooses while connecting: from the first point's station to the point's, the
// lower segment number's at each. Null for a point in the first point's group, which can't be picked.
export function chosenConnection(
  groups: ProjectMapGroup[],
  connecting: Connecting,
  to: MapPoint,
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
