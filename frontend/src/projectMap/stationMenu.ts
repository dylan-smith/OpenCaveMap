import type { Point } from '../segments/map/stationPositions'
import { stationLabelOf } from '../segments/stationLabel'
import type { ProjectMapConnection } from './api'
import { spotLabel, stationNumber } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import { spotConnections } from './spotConnections'

// Something an item of the station menu does on the project map, rather than open a page: "Connect to…" starts
// connecting from the spot, and "Remove connection to …" removes one connection at the spot, by id.
export type StationMenuAction =
  | { kind: 'connect'; from: MapSpot }
  | { kind: 'removeConnection'; connectionId: number; at: MapSpot }

// An item of a station's menu on the project map: its text, and either the page it goes to or what it does.
export type StationMenuItem =
  { text: string; to: string } | { text: string; action: StationMenuAction }

const connectTo = 'Connect to…'

// What the menu on a spot of the project map shows: the spot's label, which names the menu, its items, and where on
// the page it is anchored. It holds "Connect to…", then "Remove connection to …" for each connection at the spot,
// naming the station it connects to the spot (see spotConnections), then "Open segment" for the spot's segment, or at a
// connected spot one for each of its segments, by number, such as "Open segment 1". It holds nothing that edits a
// segment.
export function stationMenu(
  projectId: number,
  spot: MapSpot,
  connections: ProjectMapConnection[],
  at: Point,
): { label: string; items: StationMenuItem[]; at: Point } {
  const { stations } = spot
  return {
    label: stationLabelOf(spotLabel(spot)),
    items: [
      { text: connectTo, action: { kind: 'connect', from: spot } },
      ...spotConnections(spot, connections).map(({ connectionId, to }) => ({
        text: `Remove connection to ${stationNumber(to)}`,
        action: {
          kind: 'removeConnection' as const,
          connectionId,
          at: spot,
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
