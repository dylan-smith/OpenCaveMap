import { describe, expect, it } from 'vitest'
import {
  lineMarkerReach,
  clickedTarget,
  drawingPoint,
  hovers,
  pointerTarget,
  sameTarget,
  shotReach,
  stationReach,
  unsurveyedLineReach,
} from './pointerTarget'

// Three stations, in the drawing's units, joined by a shot east 100 and a shot south 100.
const points = [
  { x: 100, y: 100 },
  { x: 200, y: 100 },
  { x: 200, y: 200 },
]

describe('pointerTarget', () => {
  it.each([
    ['on a station', { x: 200, y: 100 }, { station: 1 }],
    [
      'just within reach of a station',
      { x: 100 + stationReach, y: 100 },
      { station: 0 },
    ],
    ['on a shot, between its stations', { x: 150, y: 100 }, { shot: 0 }],
    [
      'just within reach of a shot',
      { x: 200 + shotReach, y: 150 },
      { shot: 1 },
    ],
    [
      'just out of reach of a shot',
      { x: 150, y: 100 + shotReach + 1 },
      undefined,
    ],
    ['out of reach of everything', { x: 300, y: 300 }, undefined],
    // The station at the end of both shots is within reach, and so are both shots.
    ['at a station on the end of a shot', { x: 195, y: 105 }, { station: 1 }],
  ])('finds what is %s', (_, pointer, expected) => {
    expect(pointerTarget(pointer, points)).toEqual(expected)
  })

  it.each([
    ['nearer the first', { x: 101, y: 100 }, { station: 0 }],
    ['nearer the second', { x: 104, y: 100 }, { station: 1 }],
    ['nearer the third', { x: 106, y: 100 }, { station: 2 }],
  ])(
    'finds the nearest of stacked stations when %s',
    (_, pointer, expected) => {
      const stacked = [
        { x: 100, y: 100 },
        { x: 103, y: 100 },
        { x: 106, y: 100 },
      ]
      expect(pointerTarget(pointer, stacked)).toEqual(expected)
    },
  )

  it('finds the nearest shot where two are within reach', () => {
    // Two shots side by side, 6 apart, from a station far to the west.
    const parallel = [
      { x: 0, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 106 },
      { x: 0, y: 106 },
    ]
    expect(pointerTarget({ x: 100, y: 101 }, parallel)).toEqual({ shot: 0 })
    expect(pointerTarget({ x: 100, y: 105 }, parallel)).toEqual({ shot: 2 })
  })

  it.each([
    ['nothing between two segments', { x: 200, y: 150 }, undefined],
    // Nearer the line between the two segments than the shot of the second.
    ['the shot of a segment beside it', { x: 201, y: 192 }, { shot: 2 }],
  ])(
    'finds %s, as no shot joins a segment’s last station to the next one’s first',
    (_, pointer, expected) => {
      // Two segments of one shot each, the second starting south of where the first ends.
      const segments = [
        { x: 0, y: 100 },
        { x: 200, y: 100 },
        { x: 200, y: 220 },
        { x: 215, y: 100 },
      ]
      expect(
        pointerTarget(pointer, segments, { segmentStarts: [0, 2] }),
      ).toEqual(expected)
    },
  )

  it('finds a shot of no length as a station', () => {
    const stacked = [
      { x: 100, y: 100 },
      { x: 100, y: 100 },
    ]
    expect(pointerTarget({ x: 100, y: 100 }, stacked)).toEqual({ station: 0 })
  })

  it.each([
    ['on the label', { x: 100, y: 80 }, { station: 0 }],
    [
      'just within reach of the label',
      { x: 100, y: 80 - stationReach },
      { station: 0 },
    ],
    ['out of reach of the label', { x: 100, y: 79 - stationReach }, undefined],
  ])(
    'finds a station by a label beside it, as a T’s, %s',
    (_, pointer, expected) => {
      expect(
        pointerTarget(pointer, points, {
          stationLabels: [{ station: 0, x: 100, y: 80 }],
        }),
      ).toEqual(expected)
    },
  )

  it('finds nothing on a segment map with nothing drawn', () => {
    expect(pointerTarget({ x: 100, y: 100 }, [])).toBeUndefined()
  })

  // Line markers in the order drawn: one halfway along the first shot, one on the station between the shots, one on
  // the second shot drawn first, and two on top of each other just before it, of which the last is drawn on top.
  const lineMarkers = [
    { key: 'middle', x: 150, y: 100 },
    { key: 'station', x: 200, y: 100 },
    { key: 'beside', x: 200, y: 160 },
    { key: 'under', x: 200, y: 150 },
    { key: 'over', x: 200, y: 150 },
  ]

  it.each([
    [
      'on a line marker over a shot',
      { x: 150, y: 100 },
      { lineMarker: 'middle' },
    ],
    [
      'just within reach of a line marker, beyond what is drawn',
      { x: 150, y: 100 + lineMarkerReach },
      { lineMarker: 'middle' },
    ],
    [
      'just out of reach of a line marker, but on its shot',
      { x: 150 + lineMarkerReach + 1, y: 100 },
      { shot: 0 },
    ],
    [
      'on a line marker over a station',
      { x: 200, y: 100 },
      { lineMarker: 'station' },
    ],
    [
      'nearer a line marker drawn under others within reach',
      { x: 200, y: 157 },
      { lineMarker: 'beside' },
    ],
    [
      'on two line markers at one spot',
      { x: 200, y: 150 },
      { lineMarker: 'over' },
    ],
    ['out of reach of every line marker', { x: 100, y: 100 }, { station: 0 }],
  ])('finds what is %s', (_, pointer, expected) => {
    expect(pointerTarget(pointer, points, { lineMarkers })).toEqual(expected)
  })

  it.each([
    ['nearer the station', { x: 102, y: 100 }, { station: 0 }],
    [
      'as near the line marker as the station',
      { x: 106.5, y: 100 },
      { lineMarker: 'a' },
    ],
    ['nearer the line marker', { x: 107, y: 100 }, { lineMarker: 'a' }],
  ])(
    'finds a station or a line marker 13 units from it, both within reach, for a pointer %s',
    (_, pointer, expected) => {
      expect(
        pointerTarget(pointer, points, {
          lineMarkers: [{ key: 'a', x: 113, y: 100 }],
        }),
      ).toEqual(expected)
    },
  )

  // An unsurveyed line off the first shot, its stub running south from 10 below the shot's middle, and one starting on
  // the station between the shots, heading east.
  const unsurveyedLines = [
    { key: 'off', start: { x: 150, y: 110 }, end: { x: 150, y: 138 } },
    { key: 'tee', start: { x: 200, y: 100 }, end: { x: 228, y: 100 } },
  ]

  it.each([
    ['on its stub', { x: 150, y: 125 }, { unsurveyedLine: 'off' }],
    [
      'just within reach of its stub, beyond what is drawn',
      { x: 150 + unsurveyedLineReach, y: 125 },
      { unsurveyedLine: 'off' },
    ],
    [
      'as near its stub as the shot it is off',
      { x: 150, y: 105 },
      { unsurveyedLine: 'off' },
    ],
    [
      'on its start, on a station',
      { x: 200, y: 100 },
      { unsurveyedLine: 'tee' },
    ],
    [
      'just out of reach of its stub, but on a shot',
      { x: 159, y: 104 },
      { shot: 0 },
    ],
  ])(
    'finds an unsurveyed line where the pointer is %s',
    (_, pointer, expected) => {
      expect(pointerTarget(pointer, points, { unsurveyedLines })).toEqual(
        expected,
      )
    },
  )

  it.each([
    [
      'nearer the unsurveyed line',
      { x: 153, y: 120 },
      { unsurveyedLine: 'off' },
    ],
    ['as near both', { x: 155, y: 120 }, { lineMarker: 'a' }],
    ['nearer the line marker', { x: 158, y: 120 }, { lineMarker: 'a' }],
  ])(
    'finds an unsurveyed line or a line marker 10 units from its stub, both within reach, for a pointer %s',
    (_, pointer, expected) => {
      expect(
        pointerTarget(pointer, points, {
          lineMarkers: [{ key: 'a', x: 160, y: 120 }],
          unsurveyedLines,
        }),
      ).toEqual(expected)
    },
  )

  it('finds a station nearer than a line marker that is nearer than an unsurveyed line, all within reach', () => {
    // The line marker is 6 from the pointer and the stub 7, so the line marker is the only one left, and the station,
    // 4 away, wins over it.
    expect(
      pointerTarget({ x: 104, y: 100 }, points, {
        lineMarkers: [{ key: 'a', x: 110, y: 100 }],
        unsurveyedLines: [
          { key: 'u', start: { x: 104, y: 107 }, end: { x: 104, y: 135 } },
        ],
      }),
    ).toEqual({ station: 0 })
  })
})

describe('clickedTarget', () => {
  it.each([
    ['a shot for a click on it', { shot: 1 }, false, { shot: 1 }],
    [
      'a line marker for a click on it',
      { lineMarker: 'a' },
      false,
      { lineMarker: 'a' },
    ],
    ['nothing for a click on a shot that ends a drag', { shot: 1 }, true, null],
    [
      'nothing for a click on a line marker that ends a drag',
      { lineMarker: 'a' },
      true,
      null,
    ],
    ['a station for a click on it', { station: 1 }, false, { station: 1 }],
    [
      'nothing for a click on a station that ends a drag',
      { station: 1 },
      true,
      null,
    ],
    ['empty space for a click on nothing', undefined, false, { empty: true }],
    [
      'nothing for a click on empty space that ends a drag',
      undefined,
      true,
      null,
    ],
  ])('picks %s', (_, target, endsDrag, expected) => {
    expect(clickedTarget(target, endsDrag)).toEqual(expected)
  })
})

describe('sameTarget', () => {
  it.each([
    ['the same station', { station: 1 }, { station: 1 }, true],
    ['two stations', { station: 1 }, { station: 2 }, false],
    ['the same shot', { shot: 0 }, { shot: 0 }, true],
    [
      'a station and a shot of the same index',
      { station: 0 },
      { shot: 0 },
      false,
    ],
    ['the same line marker', { lineMarker: 'a' }, { lineMarker: 'a' }, true],
    ['two line markers', { lineMarker: 'a' }, { lineMarker: 'b' }, false],
    ['a line marker and a shot', { lineMarker: 'a' }, { shot: 0 }, false],
    ['nothing and nothing', undefined, undefined, true],
    [
      'the same unsurveyed line',
      { unsurveyedLine: 'u' },
      { unsurveyedLine: 'u' },
      true,
    ],
    [
      'two unsurveyed lines',
      { unsurveyedLine: 'u' },
      { unsurveyedLine: 'v' },
      false,
    ],
    [
      'an unsurveyed line and a line marker of the same key',
      { unsurveyedLine: 'a' },
      { lineMarker: 'a' },
      false,
    ],
    ['a station and nothing', { station: 0 }, undefined, false],
  ])('finds %s', (_, a, b, expected) => {
    expect(sameTarget(a, b)).toBe(expected)
  })
})

describe('hovers', () => {
  it.each([
    ['mouse', true],
    ['pen', true],
    ['touch', false],
  ])('finds whether a %s hovers', (pointerType, expected) => {
    expect(hovers(pointerType)).toBe(expected)
  })
})

describe('drawingPoint', () => {
  const box = { width: 400, height: 300 }

  it.each([
    [
      'shown at its own size',
      { left: 0, top: 0, width: 400, height: 300 },
      { x: 120, y: 80 },
      { x: 120, y: 80 },
    ],
    [
      'shown at half its size, away from the corner of the page',
      { left: 50, top: 20, width: 200, height: 150 },
      { x: 110, y: 60 },
      { x: 120, y: 80 },
    ],
    // A box taller than the drawing's shape centres the drawing in it.
    [
      'centred in a taller box',
      { left: 0, top: 0, width: 400, height: 500 },
      { x: 120, y: 180 },
      { x: 120, y: 80 },
    ],
    [
      'centred in a wider box',
      { left: 0, top: 0, width: 600, height: 300 },
      { x: 220, y: 80 },
      { x: 120, y: 80 },
    ],
  ])('converts the pointer on a drawing %s', (_, shown, pointer, expected) => {
    expect(drawingPoint(pointer, shown, box)).toEqual(expected)
  })

  it('converts nothing on a drawing that isn’t shown', () => {
    expect(
      drawingPoint(
        { x: 0, y: 0 },
        { left: 0, top: 0, width: 0, height: 0 },
        box,
      ),
    ).toBeNull()
  })
})
