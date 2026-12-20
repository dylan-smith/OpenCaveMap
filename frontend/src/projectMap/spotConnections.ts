import type { ProjectMapConnection } from './api'
import { stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import type { SegmentStation } from './segmentStation'

// The connections at a spot, each with the station it connects to the spot: walking the connections out from the
// spot's first station, the end of each that is further from it. As connections never form a loop, each station but
// the first is reached by exactly one connection, so no two name the same station. In the order of the spot's
// stations, lower segment number first. A connection has no direction, so either of its ends may be the nearer.
export function spotConnections(
  { stations }: MapSpot,
  connections: ProjectMapConnection[],
): { connectionId: number; to: SegmentStation }[] {
  const byId = new Map(stations.map((station) => [stationId(station), station]))
  const first = stationId(stations[0])
  const reached = new Set([first])
  const waiting = [first]
  const found: { connectionId: number; to: SegmentStation }[] = []
  for (let from = waiting.shift(); from !== undefined; from = waiting.shift()) {
    for (const { id, stationId: one, otherStationId: other } of connections) {
      const next = one === from ? other : other === from ? one : null
      const to = next === null ? undefined : byId.get(next)
      if (next !== null && to !== undefined && !reached.has(next)) {
        reached.add(next)
        waiting.push(next)
        found.push({ connectionId: id, to })
      }
    }
  }
  return found.sort(
    (one, other) => stations.indexOf(one.to) - stations.indexOf(other.to),
  )
}
