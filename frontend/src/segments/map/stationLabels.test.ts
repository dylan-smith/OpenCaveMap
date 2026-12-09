import { describe, expect, it } from 'vitest'
import { stationLabels } from './stationLabels'
import type { LabelSpace, StationLabel } from './stationLabels'
import type { Point } from './stationPositions'

// A box 200 wide and 100 high. At a font size of 10, a label takes a line 12 high, and 6 across for each character with
// 2 clear after it, so "3.0" needs 20. With no offset, a label's corner is at its station.
const space: LabelSpace = { width: 200, height: 100, fontSize: 10, offset: 0 }

// Stations along a line east, at these distances in the box's units.
function east(...xs: number[]): Point[] {
  return xs.map((x) => ({ x, y: 50 }))
}

describe('stationLabels', () => {
  it.each<[string, Point[], string[]]>([
    ['no stations', [], []],
    ['a single station', east(0), ['3.0']],
    ['stations far apart', east(0, 30, 60), ['3.0', '3.1', '3.2']],
    ['stations just far enough apart', east(0, 20, 40), ['3.0', '3.1', '3.2']],
    ['a station too close to the first', east(0, 10, 30), ['3.0', '3.2']],
    ['a station too close to the last', east(0, 30, 40), ['3.0', '3.2']],
    [
      'every other station of close ones',
      east(0, 10, 20, 30, 40),
      ['3.0', '3.2', '3.4'],
    ],
    [
      'close stations one above another, a label’s height apart',
      [
        { x: 0, y: 30 },
        { x: 0, y: 42 },
        { x: 0, y: 54 },
      ],
      ['3.0', '3.1', '3.2'],
    ],
    [
      'a station whose label is too close to one above it',
      [
        { x: 0, y: 30 },
        { x: 5, y: 39 },
        { x: 0, y: 60 },
      ],
      ['3.0', '3.2'],
    ],
  ])('keeps the labels of %s', (_, points, labels) => {
    expect(stationLabels(points, 3, space).map((label) => label.text)).toEqual(
      labels,
    )
  })

  it('measures each label by its own length', () => {
    // "12.0" needs 26, so a station 20 east of it is too close, though "3.0" would have fitted.
    const labels = stationLabels(east(0, 20, 60), 12, space)

    expect(labels.map((label) => label.text)).toEqual(['12.0', '12.2'])
  })

  it.each<[string, number, Point[], StationLabel[]]>([
    [
      'above and to the right of its station',
      3,
      east(0, 30),
      [
        { text: '3.0', x: 0, y: 50, anchor: 'start' },
        { text: '3.1', x: 30, y: 50, anchor: 'start' },
      ],
    ],
    [
      'to the left, at the east edge',
      3,
      east(100, 190),
      [
        { text: '3.0', x: 100, y: 50, anchor: 'start' },
        { text: '3.1', x: 190, y: 50, anchor: 'end' },
      ],
    ],
    // "1234.1" needs 38, which would run past the edge at 200.
    [
      'to the left, when a long label would run past the east edge',
      1234,
      east(60, 170),
      [
        { text: '1234.0', x: 60, y: 50, anchor: 'start' },
        { text: '1234.1', x: 170, y: 50, anchor: 'end' },
      ],
    ],
    [
      'the last to the left, when the segment ends where it began',
      3,
      east(100, 100),
      [
        { text: '3.0', x: 100, y: 50, anchor: 'start' },
        { text: '3.1', x: 100, y: 50, anchor: 'end' },
      ],
    ],
    [
      'the last below, when it ends too close to where it began for either side',
      3,
      east(100, 105),
      [
        { text: '3.0', x: 100, y: 50, anchor: 'start' },
        { text: '3.1', x: 105, y: 62, anchor: 'start' },
      ],
    ],
  ])('places a label %s', (_, segmentNumber, points, labels) => {
    expect(stationLabels(points, segmentNumber, space)).toEqual(labels)
  })
})
