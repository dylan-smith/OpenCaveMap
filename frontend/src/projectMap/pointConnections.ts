import type { ProjectMapConnection } from './api'
import { stationId } from './connectedPoints'
import type { MapPoint } from './connectedPoints'
import type { MapStation } from './runOfSegments'

// The connections at a point, each with the station it connects to the point: walking the connections out from the
// point's first station, the end of each that is further from it. As connections never form a loop, each station but
// the first is reached by exactly one connection, so no two name the same station. In the order of the point's
// stations, lower segment number first. A connection has no direction, so either of its ends may be the nearer.
export function pointConnections(
  { stations }: MapPoint,
  connections: ProjectMapConnection[],
): { connectionId: number; to: MapStation }[] {
  const byId = new Map(stations.map((station) => [stationId(station), station]))
  const first = stationId(stations[0])
  const reached = new Set([first])
  const waiting = [first]
  const found: { connectionId: number; to: MapStation }[] = []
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
