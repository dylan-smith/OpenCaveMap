import { describe, expect, it } from 'vitest'
import type { ProjectMapConnection } from './api'
import { mapSegment, mapStation } from './fixtures'
import { stationMenu } from './stationMenu'

const one = mapSegment(10, 1, [mapStation(100, 0, 0), mapStation(101, 0, 0)])
const two = mapSegment(20, 2, [mapStation(200, 0, 0), mapStation(201, 0, 0)])
const three = mapSegment(30, 3, [mapStation(300, 0, 0)])
const at = { x: 30, y: 40 }

// A connection of the stations with these ids.
function connection(id: number, stationId: number, otherStationId: number) {
  return { id, stationId, otherStationId }
}

// Each item as its text and the page it opens, or the kind of action it takes, with the connection it removes.
function items(
  stations: { segment: typeof one; station: number }[],
  connections: ProjectMapConnection[],
) {
  const menu = stationMenu(7, { stations }, connections, at)
  return {
    label: menu.label,
    items: menu.items.map((item) =>
      'to' in item
        ? [item.text, item.to]
        : item.action.kind === 'connect'
          ? [item.text, 'connect']
          : [item.text, item.action.connectionId],
    ),
  }
}

describe('stationMenu', () => {
  it.each([
    {
      case: 'a station with no connection, though others have: connecting from it, and its segment',
      stations: [{ segment: one, station: 0 }],
      connections: [connection(1, 101, 200)],
      expected: {
        label: 'Station 1.0',
        items: [
          ['Connect to…', 'connect'],
          ['Open segment', '/projects/7/segments/10'],
        ],
      },
    },
    {
      case: 'a connected point: connecting from it, removing its connection, and each of its segments by number',
      stations: [
        { segment: one, station: 1 },
        { segment: two, station: 0 },
      ],
      connections: [connection(1, 101, 200)],
      expected: {
        label: 'Station 1.1 / 2.0',
        items: [
          ['Connect to…', 'connect'],
          ['Remove connection to 2.0', 1],
          ['Open segment 1', '/projects/7/segments/10'],
          ['Open segment 2', '/projects/7/segments/20'],
        ],
      },
    },
    {
      case: 'two segments connected to a third at one point: each connection by the station it joins',
      stations: [
        { segment: one, station: 1 },
        { segment: two, station: 0 },
        { segment: three, station: 0 },
      ],
      connections: [connection(5, 101, 300), connection(4, 101, 200)],
      expected: {
        label: 'Station 1.1 / 2.0 / 3.0',
        items: [
          ['Connect to…', 'connect'],
          ['Remove connection to 2.0', 4],
          ['Remove connection to 3.0', 5],
          ['Open segment 1', '/projects/7/segments/10'],
          ['Open segment 2', '/projects/7/segments/20'],
          ['Open segment 3', '/projects/7/segments/30'],
        ],
      },
    },
    {
      case: 'a chain at one point: each connection by its end further from the first station',
      stations: [
        { segment: one, station: 1 },
        { segment: two, station: 0 },
        { segment: three, station: 0 },
      ],
      connections: [connection(4, 101, 200), connection(5, 200, 300)],
      expected: {
        label: 'Station 1.1 / 2.0 / 3.0',
        items: [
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
