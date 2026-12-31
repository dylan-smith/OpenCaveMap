import { describe, expect, it } from 'vitest'
import { groupOf, mapSegment, mapStation } from './fixtures'
import { anchoredAt, layOutGroups } from './groupLayout'

// Segment n, with an id of its own, through stations at the positions given as [east, north].
function segment(number: number, ...positions: [number, number][]) {
  return mapSegment(
    number * 10,
    number,
    positions.map(([east, north], index) =>
      mapStation(number * 100 + index, east, north),
    ),
  )
}

// Each segment laid out, by its number, with its stations' positions as [x, y].
function laidOut(...groups: ReturnType<typeof groupOf>[]) {
  return layOutGroups(groups).map(({ segment, positions }) => [
    segment.number,
    positions.map(({ x, y }) => [x, y]),
  ])
}

describe('layOutGroups', () => {
  it.each([
    {
      case: 'no groups',
      groups: [],
      expected: [],
    },
    {
      case: 'one group, its westernmost and northernmost stations moved to 0',
      groups: [groupOf(segment(1, [0, 0], [-10, 5], [4, -20]))],
      expected: [
        [
          1,
          [
            [10, -5],
            [0, 0],
            [14, -25],
          ],
        ],
      ],
    },
    {
      case: 'two groups in a row, a quarter of the largest group apart, their tops in line',
      groups: [
        groupOf(segment(1, [0, 0], [40, 0])),
        groupOf(segment(2, [0, 0], [0, -8])),
      ],
      expected: [
        [
          1,
          [
            [0, 0],
            [40, 0],
          ],
        ],
        [
          2,
          [
            [50, 0],
            [50, -8],
          ],
        ],
      ],
    },
    {
      case: 'groups each a single point, the least gap apart',
      groups: [groupOf(segment(1, [3, 3])), groupOf(segment(2, [7, 7]))],
      expected: [
        [1, [[0, 0]]],
        [2, [[5, 0]]],
      ],
    },
  ])('lays out $case', ({ groups, expected }) => {
    expect(laidOut(...groups)).toEqual(expected)
  })

  // Segment 1 is laid out at [0, 0] to [40, 0], and segment 2 at [50, 0] to [50, -8], as above.
  it.each([
    {
      case: 'moves the whole row so the anchor station is where the anchor says',
      anchor: { stationId: 201, at: { x: 100, y: 10 } },
      expected: [
        [
          1,
          [
            [50, 18],
            [90, 18],
          ],
        ],
        [
          2,
          [
            [100, 18],
            [100, 10],
          ],
        ],
      ],
    },
    {
      case: "leaves the row as it is when the anchor's station isn't laid out",
      anchor: { stationId: 999, at: { x: 100, y: 10 } },
      expected: [
        [
          1,
          [
            [0, 0],
            [40, 0],
          ],
        ],
        [
          2,
          [
            [50, 0],
            [50, -8],
          ],
        ],
      ],
    },
  ])('$case', ({ anchor, expected }) => {
    const groups = [
      groupOf(segment(1, [0, 0], [40, 0])),
      groupOf(segment(2, [0, 0], [0, -8])),
    ]
    expect(
      layOutGroups(groups, anchor).map(({ segment, positions }) => [
        segment.number,
        positions.map(({ x, y }) => [x, y]),
      ]),
    ).toEqual(expected)
  })
})

describe('anchoredAt', () => {
  // Laid out with no anchor, segment 1 is at [0, 0] to [40, 0], and segment 2 at [50, 0] to [50, -8], as above.
  const groups = [
    groupOf(segment(1, [0, 0], [40, 0])),
    groupOf(segment(2, [0, 0], [0, -8])),
  ]
  it.each([
    ['where the station is laid out', null, 201, { x: 50, y: -8 }],
    [
      'where an earlier anchor has moved the station to',
      { stationId: 100, at: { x: 7, y: 3 } },
      201,
      { x: 57, y: -5 },
    ],
    ['nowhere for a station that has gone', null, 999, null],
  ])('is %s', (_, anchor, stationId, at) => {
    expect(anchoredAt(groups, anchor, stationId)).toEqual(
      at && { stationId, at },
    )
  })
})
