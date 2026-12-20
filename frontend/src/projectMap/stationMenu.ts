import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapConnection } from './api'
import { pointLabel, stationId } from './connectedPoints'
import type { MapPoint } from './connectedPoints'
import type { MapStation } from './joinedSegments'

// Something an item of the station menu does on the project map, rather than open a page: "Connect to…" starts
// connecting from the point, and "Remove connection to …" removes one connection at it, by id, keeping the point's
// first station where it is on the screen.
export type StationMenuAction =
  | { kind: 'connect'; from: MapPoint }
  | { kind: 'removeConnection'; connectionId: number; keep: MapStation }

// An item of a station's menu on the project map: its text, and either the page it goes to or what it does.
export type StationMenuItem =
  { text: string; to: string } | { text: string; action: StationMenuAction }

const connectTo = 'Connect to…'

// The connections at a point, each with the station it joins to the point: walking the connections out from the
// point's first station, the end of each that is further from it. As connections never form a loop, each station but
// the first is reached by exactly one connection, so no two entries name the same station. In the order of the point's
// stations, lower segment number first.
function pointConnections(
  { stations }: MapPoint,
  connections: ProjectMapConnection[],
) {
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

// What the menu on a point of the project map shows: the point's label, which names the menu, its items, and where on
// the page it is anchored. It holds "Connect to…", then "Remove connection to …" for each connection at the point,
// naming the station it joins to the point (see pointConnections), then "Open segment" for the point's segment, or at a
// connected point one for each of its segments, by number, such as "Open segment 1". It holds nothing that edits a
// segment.
export function stationMenu(
  projectId: number,
  point: MapPoint,
  connections: ProjectMapConnection[],
  at: Point,
): { label: string; items: StationMenuItem[]; at: Point } {
  const { stations } = point
  return {
    label: `Station ${pointLabel(point)}`,
    items: [
      { text: connectTo, action: { kind: 'connect', from: point } },
      ...pointConnections(point, connections).map(({ connectionId, to }) => ({
        text: `Remove connection to ${pointLabel({ stations: [to] })}`,
        action: {
          kind: 'removeConnection' as const,
          connectionId,
          keep: stations[0],
        },
      })),
      ...stations.map(({ segment }) => ({
        text:
          stations.length > 1
            ? `Open segment ${segment.number}`
            : 'Open segment',
        to: `/projects/${projectId}/segments/${segment.id}`,
      })),
    ],
    at,
  }
}

export type StationMenuContents = ReturnType<typeof stationMenu>
