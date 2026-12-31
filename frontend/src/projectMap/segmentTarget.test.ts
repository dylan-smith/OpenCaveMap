import { describe, expect, it } from 'vitest'
import type { ProjectMapSegment } from './api'
import { connectedSpots } from './connectedSpots'
import { mapSegment, mapStation, projectMap } from './fixtures'
import {
  drawnHighlights,
  foundTarget,
  listedTarget,
  targetRow,
  targetText,
} from './segmentTarget'

// Segments 1, 2 and 3, each with three stations, whose ids are 100 times the number plus the station's position.
// Stations 1.1, 2.0 and 3.2 are one spot, and only 2.0 is marked, and at another depth.
const [one, two, three] = [1, 2, 3].map((number): ProjectMapSegment =>
  mapSegment(
    number * 10,
    number,
    [0, 1, 2].map((station) => ({
      ...mapStation(number * 100 + station, 0, 0),
      ...(number === 2 &&
        station === 0 && {
          depthReading: 0,
          openWater: true,
          stationType: 'endOfLine',
        }),
    })),
  ),
)
const { spotOf } = connectedSpots(
  [one, two, three],
  [
    { id: 1, stationId: 200, otherStationId: 101 },
    { id: 2, stationId: 200, otherStationId: 302 },
  ],
)

describe('foundTarget', () => {
  it.each([
    ['its segment’s last station', 20, { station: 2 }, true],
    ['nothing once its station has gone', 20, { station: 3 }, false],
    ['nothing once its segment has gone', 40, { station: 0 }, false],
    ['a shot of its segment', 20, { shot: 1 }, true],
    ['nothing once its shot has gone', 20, { shot: 2 }, false],
  ])('is %s', (_, segmentId, target, found) => {
    expect(foundTarget({ segmentId, target }, [one, two, three])).toEqual(
      found ? { segment: two, target } : null,
    )
  })

  it('is nothing for no place', () => {
    expect(foundTarget(null, [one, two, three])).toBeNull()
  })

  it.each([
    [
      'a line marker of its segment',
      10,
      { lineMarker: 'line-marker-301' },
      true,
    ],
    [
      'a line marker now on another segment',
      12,
      { lineMarker: 'line-marker-301' },
      true,
    ],
    [
      'an unsurveyed line now on another segment',
      12,
      { unsurveyedLine: 'unsurveyed-line-401' },
      true,
    ],
    [
      'nothing once its line marker has gone',
      10,
      { lineMarker: 'line-marker-302' },
      false,
    ],
  ])('is %s', (_, segmentId, target, found) => {
    const segments = projectMap().groups.flatMap((group) => group.segments)
    expect(foundTarget({ segmentId, target }, segments)).toEqual(
      found ? { segment: segments[0], target } : null,
    )
  })
})

describe('listedTarget', () => {
  it.each([
    [
      'the selected segment’s station at a connected spot',
      { segment: one, target: { station: 1 } },
      three,
      [3, { station: 2 }],
    ],
    [
      'the lowest-numbered segment’s station at a connected spot the selected one has none at',
      { segment: three, target: { station: 2 } },
      mapSegment(40, 4, []),
      [1, { station: 1 }],
    ],
    [
      'a station with no connection on another segment',
      { segment: two, target: { station: 2 } },
      one,
      [2, { station: 2 }],
    ],
    [
      'a shot on another segment',
      { segment: two, target: { shot: 0 } },
      one,
      [2, { shot: 0 }],
    ],
  ])('is %s', (_, pointed, selected, expected) => {
    const listed = listedTarget(pointed, selected.id, spotOf)
    expect([listed.segment.number, listed.target]).toEqual(expected)
  })
})

describe('targetRow', () => {
  const [{ segments }] = projectMap().groups
  it.each([
    ['a station', { station: 2 }, 'station-103'],
    ['a shot', { shot: 0 }, 'shot-1000'],
    [
      'a line marker, its shot’s',
      { lineMarker: 'line-marker-301' },
      'shot-1001',
    ],
    [
      'an unsurveyed line, its shot’s',
      { unsurveyedLine: 'unsurveyed-line-401' },
      'shot-1000',
    ],
  ])('is the row of %s', (_, target, expected) => {
    expect(targetRow({ segment: segments[0], target })).toBe(expected)
  })
})

describe('drawnHighlights', () => {
  it.each([
    [
      'every station at the spot of a connected station’s row',
      'station-101',
      [
        [10, { station: 1 }],
        [20, { station: 0 }],
        [30, { station: 2 }],
      ],
    ],
    [
      'the one station of a row with no connection',
      'station-100',
      [[10, { station: 0 }]],
    ],
    ['the shot of a shot’s row', 'shot-1001', [[10, { shot: 1 }]]],
    ['nothing for another segment’s row', 'station-201', []],
    ['nothing for no row', null, []],
  ])('are %s', (_, row, expected) => {
    expect([...drawnHighlights(one, row, spotOf)]).toEqual(expected)
  })
})

describe('targetText', () => {
  it('has a line for each station at a connected spot, lower segment number first, with its own marks and depth', () => {
    expect(
      targetText({ segment: three, target: { station: 2 } }, 'metric', spotOf),
    ).toBe(
      'Station 1.1 · 10 m\nStation 2.0 · Open water · End of line · 0 m\nStation 3.2 · 10 m',
    )
  })

  // The unsurveyed line's offset distance comes in metres, whatever the readings are in.
  it.each([
    ['metric', 'Unsurveyed line · 3.05 m off Shot 1.1 · heading 0°'],
    ['imperial', 'Unsurveyed line · 10 ft off Shot 1.1 · heading 0°'],
  ] as const)(
    'words an unsurveyed line in the project’s unit system, %s',
    (unitSystem, expected) => {
      const [{ segments }] = projectMap().groups
      segments[0].shots[0].unsurveyedLines[0].offsetDistance = 3.048
      expect(
        targetText(
          {
            segment: segments[0],
            target: { unsurveyedLine: 'unsurveyed-line-401' },
          },
          unitSystem,
          spotOf,
        ),
      ).toBe(expected)
    },
  )
})
