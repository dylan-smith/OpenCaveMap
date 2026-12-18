import { describe, expect, it } from 'vitest'
import { lineMarkerPlace, placedLineMarkers } from './lineMarkerPlace'

// The drawing's y runs down, so a shot drawn towards the top of it runs north, and a rotation of 90 points south.
const origin = { x: 100, y: 100 }

describe('lineMarkerPlace', () => {
  it.each([
    [
      'halfway along a shot east, pointing to the station it runs to',
      { x: 200, y: 100 },
      0.5,
      'towardsTo' as const,
      90,
      { x: 150, y: 100, rotation: 0 },
    ],
    [
      'halfway along a shot east, pointing back to the station it runs from',
      { x: 200, y: 100 },
      0.5,
      'towardsFrom' as const,
      90,
      { x: 150, y: 100, rotation: 180 },
    ],
    [
      'at the start of a shot north, pointing back',
      { x: 100, y: 0 },
      0,
      'towardsFrom' as const,
      0,
      { x: 100, y: 100, rotation: 90 },
    ],
    [
      'at the end of a shot south-west, pointing on',
      { x: 0, y: 200 },
      1,
      'towardsTo' as const,
      225,
      { x: 0, y: 200, rotation: 135 },
    ],
    [
      'on a shot of no length, turned to its azimuth of north',
      origin,
      0.5,
      'towardsTo' as const,
      0,
      { x: 100, y: 100, rotation: 270 },
    ],
    [
      'on a shot of no length, turned back from its azimuth of east',
      origin,
      0.5,
      'towardsFrom' as const,
      90,
      { x: 100, y: 100, rotation: 180 },
    ],
    [
      'halfway along a shot south-west, with no direction, turned towards the station it runs to',
      { x: 0, y: 200 },
      0.5,
      null,
      225,
      { x: 50, y: 150, rotation: 135 },
    ],
  ])(
    'places a line marker %s',
    (_, to, position, direction, azimuth, expected) => {
      const place = lineMarkerPlace(origin, to, position, direction, azimuth)
      expect(place.x).toBeCloseTo(expected.x)
      expect(place.y).toBeCloseTo(expected.y)
      expect(place.rotation).toBeCloseTo(expected.rotation)
    },
  )
})

describe('placedLineMarkers', () => {
  // Two shots are drawn, from three points; the third shot can't be.
  const points = [origin, { x: 200, y: 100 }, { x: 200, y: 200 }]
  const shots = [{ azimuth: 90 }, { azimuth: 180 }, { azimuth: null }]

  it('places the line markers of the shots that are drawn, in the order given', () => {
    expect(
      placedLineMarkers(points, shots, [
        {
          key: 'a',
          shot: 1,
          position: 0.5,
          type: 'arrow',
          direction: 'towardsTo',
          color: 'blue',
        },
        {
          key: 'b',
          shot: 2,
          position: 0.5,
          type: 'arrow',
          direction: 'towardsTo',
          color: 'red',
        },
        {
          key: 'c',
          shot: 0,
          position: 0,
          type: 'cookie',
          direction: null,
          color: 'white',
        },
      ]),
    ).toEqual([
      {
        key: 'a',
        type: 'arrow',
        color: 'blue',
        start: { shot: 1, position: 0.5, order: 0 },
        x: 200,
        y: 150,
        rotation: 90,
      },
      {
        key: 'c',
        type: 'cookie',
        color: 'white',
        start: { shot: 0, position: 0, order: 0 },
        x: 100,
        y: 100,
        rotation: 0,
      },
    ])
  })
})
