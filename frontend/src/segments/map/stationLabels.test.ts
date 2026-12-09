import { describe, expect, it } from 'vitest'
import { stationLabels } from './stationLabels'
import type { Point } from './stationPositions'

// At a font size of 10, a label takes a line 12 high, and 6 across for each character with 2 clear after it, so "3.0"
// needs 20.
const fontSize = 10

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
    ['the first and last, even when they overlap', east(0, 5), ['3.0', '3.1']],
    [
      'every other station of close ones',
      east(0, 10, 20, 30, 40),
      ['3.0', '3.2', '3.4'],
    ],
    [
      'close stations one above another, a label’s height apart',
      [
        { x: 0, y: 0 },
        { x: 0, y: 12 },
        { x: 0, y: 24 },
      ],
      ['3.0', '3.1', '3.2'],
    ],
    [
      'a station whose label is too close to one above it',
      [
        { x: 0, y: 0 },
        { x: 5, y: 9 },
        { x: 0, y: 30 },
      ],
      ['3.0', '3.2'],
    ],
  ])('keeps the labels of %s', (_, points, labels) => {
    expect(
      stationLabels(points, 3, fontSize).map((label) => label.text),
    ).toEqual(labels)
  })

  it('measures each label by its own length', () => {
    // "12.0" needs 26, so a station 20 east of it is too close, though "3.0" would have fitted.
    const labels = stationLabels(east(0, 20, 60), 12, fontSize)

    expect(labels.map((label) => label.text)).toEqual(['12.0', '12.2'])
  })

  it('places each label kept at its station', () => {
    const points = east(0, 30)

    expect(stationLabels(points, 3, fontSize)).toEqual([
      { text: '3.0', at: points[0] },
      { text: '3.1', at: points[1] },
    ])
  })
})
