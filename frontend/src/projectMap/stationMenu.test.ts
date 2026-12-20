import { describe, expect, it } from 'vitest'
import { mapSegment, mapStation } from './fixtures'
import { stationMenu } from './stationMenu'

const one = mapSegment(10, 1, [mapStation(100, 0, 0), mapStation(101, 0, 0)])
const two = mapSegment(20, 2, [mapStation(200, 0, 0), mapStation(201, 0, 0)])
const at = { x: 30, y: 40 }

// Each item as its text and the page it opens, or the kind of action it takes.
function items(stations: { segment: typeof one; station: number }[]) {
  const menu = stationMenu(7, { stations }, at)
  return {
    label: menu.label,
    items: menu.items.map((item) =>
      'to' in item ? [item.text, item.to] : [item.text, item.action.kind],
    ),
  }
}

describe('stationMenu', () => {
  it.each([
    {
      case: 'a station with no connection: connecting from it, and its segment',
      stations: [{ segment: one, station: 1 }],
      expected: {
        label: 'Station 1.1',
        items: [
          ['Connect to…', 'connect'],
          ['Open segment', '/projects/7/segments/10'],
        ],
      },
    },
    {
      case: 'a connected point: connecting from it, and each of its segments by number',
      stations: [
        { segment: one, station: 1 },
        { segment: two, station: 0 },
      ],
      expected: {
        label: 'Station 1.1 / 2.0',
        items: [
          ['Connect to…', 'connect'],
          ['Open segment 1', '/projects/7/segments/10'],
          ['Open segment 2', '/projects/7/segments/20'],
        ],
      },
    },
  ])('holds, for $case', ({ stations, expected }) => {
    expect(items(stations)).toEqual(expected)
  })
})
