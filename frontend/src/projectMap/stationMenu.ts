import type { Point } from '../segments/map/stationPositions'
import type { MapStation } from './joinedSegments'

// An item of a station's menu on the project map: its text, and the page it goes to.
export type StationMenuItem = { text: string; to: string }

// What the menu on a station of the project map shows: the station's label, which names the menu, its items, and
// where on the page it is anchored. The project map edits nothing, so its only item opens the station's segment.
export function stationMenu(
  projectId: number,
  { segment, station }: MapStation,
  at: Point,
): { label: string; items: StationMenuItem[]; at: Point } {
  return {
    label: `Station ${segment.number}.${station}`,
    items: [
      {
        text: 'Open segment',
        to: `/projects/${projectId}/segments/${segment.id}`,
      },
    ],
    at,
  }
}

export type StationMenuContents = ReturnType<typeof stationMenu>
