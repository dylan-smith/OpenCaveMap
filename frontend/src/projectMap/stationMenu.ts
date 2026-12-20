import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapConnection } from './api'
import { pointLabel } from './connectedPoints'
import type { MapPoint } from './connectedPoints'
import { pointConnections } from './pointConnections'

// Something an item of the station menu does on the project map, rather than open a page: "Connect to…" starts
// connecting from the point, and "Remove connection to …" removes one connection at the point, by id.
export type StationMenuAction =
  | { kind: 'connect'; from: MapPoint }
  | { kind: 'removeConnection'; connectionId: number; at: MapPoint }

// An item of a station's menu on the project map: its text, and either the page it goes to or what it does.
export type StationMenuItem =
  { text: string; to: string } | { text: string; action: StationMenuAction }

const connectTo = 'Connect to…'

// What the menu on a point of the project map shows: the point's label, which names the menu, its items, and where on
// the page it is anchored. It holds "Connect to…", then "Remove connection to …" for each connection at the point,
// naming the station it connects to the point (see pointConnections), then "Open segment" for the point's segment, or at a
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
          at: point,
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
