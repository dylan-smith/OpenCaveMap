import { describe, expect, it } from 'vitest'
import { stationPositions } from './stationPositions'
import type { Point, PositionReadings } from './stationPositions'

// A segment of two stations at depths 0 and depthChange, joined by one shot.
function oneShot(
  distance: number | null,
  azimuth: number | null,
  depthChange: number | null = 0,
): PositionReadings {
  return {
    stations: [{ depth: 0 }, { depth: depthChange }],
    shots: [{ distance, azimuth }],
  }
}

// Positions to 9 decimals, so a sine that is nearly zero compares as zero.
function rounded(points: Point[]) {
  return points.map(({ x, y }) => ({
    x: Number(x.toFixed(9)) + 0,
    y: Number(y.toFixed(9)) + 0,
  }))
}

describe('stationPositions', () => {
  it.each<[string, PositionReadings, Point[]]>([
    [
      'north',
      oneShot(10, 0),
      [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ],
    ],
    [
      'east',
      oneShot(10, 90),
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    ],
    [
      'south',
      oneShot(10, 180),
      [
        { x: 0, y: 0 },
        { x: 0, y: -10 },
      ],
    ],
    [
      'west',
      oneShot(10, 270),
      [
        { x: 0, y: 0 },
        { x: -10, y: 0 },
      ],
    ],
    [
      'north, as 360',
      oneShot(10, 360),
      [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ],
    ],
    [
      'north-east, level',
      oneShot(Math.SQRT2, 45),
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
    ],
    // A 3-4-5 triangle: 5 along the shot and 3 down leaves 4 across.
    [
      'east, descending',
      oneShot(5, 90, 3),
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ],
    ],
    [
      'east, ascending',
      oneShot(5, 90, -3),
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ],
    ],
    [
      'straight down',
      oneShot(5, 90, 5),
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
    ],
    // The stations differ in depth by more than the shot's distance, which can't be, so it has no length.
    [
      'impossible',
      oneShot(5, 90, 8),
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
    ],
  ])('places a shot %s', (_, readings, positions) => {
    expect(rounded(stationPositions(readings))).toEqual(positions)
  })

  it('places each shot from the end of the one before', () => {
    const readings = {
      stations: [{ depth: 0 }, { depth: 0 }, { depth: 0 }, { depth: 0 }],
      shots: [
        { distance: 10, azimuth: 90 },
        { distance: 5, azimuth: 0 },
        { distance: 2, azimuth: 270 },
      ],
    }

    expect(rounded(stationPositions(readings))).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 8, y: 5 },
    ])
  })

  it('carries on past an impossible shot', () => {
    const readings = {
      stations: [{ depth: 0 }, { depth: 20 }, { depth: 20 }],
      shots: [
        { distance: 5, azimuth: 90 },
        { distance: 3, azimuth: 0 },
      ],
    }

    expect(rounded(stationPositions(readings))).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 3 },
    ])
  })

  // The first shot is fine, and the second has the reading the row names missing or unreadable.
  it.each<[string, PositionReadings]>([
    [
      'a blank distance',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: 0 }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: null, azimuth: 0 },
        ],
      },
    ],
    [
      'an unreadable distance',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: 0 }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: Number.NaN, azimuth: 0 },
        ],
      },
    ],
    [
      'a blank azimuth',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: 0 }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: 5, azimuth: null },
        ],
      },
    ],
    [
      'an unreadable azimuth',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: 0 }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: 5, azimuth: Number.NaN },
        ],
      },
    ],
    [
      'a blank depth at its far end',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: null }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: 5, azimuth: 0 },
        ],
      },
    ],
    [
      'an unreadable depth at its far end',
      {
        stations: [{ depth: 0 }, { depth: 0 }, { depth: Number.NaN }],
        shots: [
          { distance: 10, azimuth: 90 },
          { distance: 5, azimuth: 0 },
        ],
      },
    ],
  ])('stops at a shot with %s', (_, readings) => {
    expect(rounded(stationPositions(readings))).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ])
  })

  it('places nothing past the first shot that can’t be placed, even where later shots could be', () => {
    const readings = {
      stations: [{ depth: 0 }, { depth: null }, { depth: 0 }, { depth: 0 }],
      shots: [
        { distance: 10, azimuth: 90 },
        { distance: 5, azimuth: 0 },
        { distance: 5, azimuth: 0 },
      ],
    }

    expect(stationPositions(readings)).toEqual([{ x: 0, y: 0 }])
  })

  it.each<[string, PositionReadings]>([
    [
      'nothing is typed',
      {
        stations: [{ depth: null }, { depth: null }],
        shots: [{ distance: null, azimuth: null }],
      },
    ],
    [
      'only the first depth is typed',
      {
        stations: [{ depth: 3 }, { depth: null }],
        shots: [{ distance: 10, azimuth: 90 }],
      },
    ],
    [
      'only the first depth is missing',
      {
        stations: [{ depth: null }, { depth: 3 }],
        shots: [{ distance: 10, azimuth: 90 }],
      },
    ],
  ])('places the first station alone when %s', (_, readings) => {
    expect(stationPositions(readings)).toEqual([{ x: 0, y: 0 }])
  })

  it('places nothing for a segment with no stations', () => {
    expect(stationPositions({ stations: [], shots: [] })).toEqual([])
  })
})
