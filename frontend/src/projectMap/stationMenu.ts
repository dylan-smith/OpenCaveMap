import type { Point } from '../segments/map/stationPositions'
import { pointLabel } from './connectedPoints'
import type { MapPoint } from './connectedPoints'

// Something an item of the station menu does on the project map, rather than open a page: "Connect to…" starts
// connecting from the point.
export type StationMenuAction = { kind: 'connect'; from: MapPoint }

// An item of a station's menu on the project map: its text, and either the page it goes to or what it does.
export type StationMenuItem =
  { text: string; to: string } | { text: string; action: StationMenuAction }

const connectTo = 'Connect to…'

// What the menu on a point of the project map shows: the point's label, which names the menu, its items, and where on
// the page it is anchored. It holds "Connect to…", then "Open segment" for the point's segment, or at a connected
// point one for each of its segments, by number, such as "Open segment 1". It holds nothing that edits a segment.
export function stationMenu(
  projectId: number,
  point: MapPoint,
  at: Point,
): { label: string; items: StationMenuItem[]; at: Point } {
  const { stations } = point
  return {
    label: `Station ${pointLabel(point)}`,
    items: [
      { text: connectTo, action: { kind: 'connect', from: point } },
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
