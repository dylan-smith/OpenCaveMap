import { describe, expect, it } from 'vitest'
import type { ProjectMapConnection } from './api'
import { mapSegment, mapStation } from './fixtures'
import { stationMenu } from './stationMenu'
import type { StationMenuItem } from './stationMenu'

const one = mapSegment(10, 1, [mapStation(100, 0, 0), mapStation(101, 0, 0)])
const two = mapSegment(20, 2, [mapStation(200, 0, 0), mapStation(201, 0, 0)])
const three = mapSegment(30, 3, [mapStation(300, 0, 0)])
// The same segments where a spot is in open water and a T, which none of its stations' own marks say.
const inOpenWaterT = { openWater: true, stationType: 't' as const }
const [markedOne, markedTwo, markedThree] = [one, two, three].map(
  (segment) => ({
    ...segment,
    stations: segment.stations.map((station) => ({
      ...station,
      combinedMarks: inOpenWaterT,
    })),
  }),
)
const at = { x: 30, y: 40 }

// Each item as its text and the page it opens, the marks it sets, the connection it removes, or 'connect'. Which
// connections a spot has, and which station each names, is in spotConnections.test.ts.
function chosen(item: StationMenuItem) {
  if ('to' in item) {
    return item.to
  }
  const { action } = item
  return action.kind === 'mark'
    ? action.marks
    : action.kind === 'connect'
      ? 'connect'
      : action.connectionId
}

function items(
  stations: { segment: typeof one; station: number }[],
  connections: ProjectMapConnection[],
) {
  const menu = stationMenu(7, { stations }, connections, at)
  return {
    label: menu.label,
    items: menu.items.map((item) => [item.text, chosen(item)]),
  }
}

describe('stationMenu', () => {
  it.each([
    {
      case: 'a station with no connection: its marks, connecting from it, and its segment',
      stations: [{ segment: one, station: 1 }],
      connections: [],
      expected: {
        label: 'Station 1.1',
        items: [
          ['Mark as open water', { openWater: true, stationType: 'none' }],
          [
            'Mark as end of line',
            { openWater: false, stationType: 'endOfLine' },
          ],
          ['Mark as T', { openWater: false, stationType: 't' }],
          ['Connect to…', 'connect'],
          ['Open segment', '/projects/7/segments/10'],
        ],
      },
    },
    {
      case: 'a connected spot: its combined marks once, each item setting both, connecting from it, removing each of its connections, and each of its segments by number',
      stations: [
        { segment: markedOne, station: 1 },
        { segment: markedTwo, station: 0 },
        { segment: markedThree, station: 0 },
      ],
      connections: [
        { id: 4, stationId: 101, otherStationId: 200 },
        { id: 5, stationId: 101, otherStationId: 300 },
      ],
      expected: {
        label: 'Station 1.1 / 2.0 / 3.0',
        items: [
          ['Unmark as open water', { openWater: false, stationType: 't' }],
          [
            'Mark as end of line',
            { openWater: true, stationType: 'endOfLine' },
          ],
          ['Unmark as T', { openWater: true, stationType: 'none' }],
          ['Connect to…', 'connect'],
          ['Remove connection to 2.0', 4],
          ['Remove connection to 3.0', 5],
          ['Open segment 1', '/projects/7/segments/10'],
          ['Open segment 2', '/projects/7/segments/20'],
          ['Open segment 3', '/projects/7/segments/30'],
        ],
      },
    },
  ])('holds, for $case', ({ stations, connections, expected }) => {
    expect(items(stations, connections)).toEqual(expected)
  })
})
