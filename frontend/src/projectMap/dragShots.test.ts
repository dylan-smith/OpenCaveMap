import { describe, expect, it } from 'vitest'
import type { MapGrab } from '../segments/map/mapPress'
import { dragShots } from './dragShots'

// Two segments connected at (200, 100), each with an unsurveyed line.
const first = {
  points: [
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 200, y: 200 },
  ],
  unsurveyedLines: [{ key: 'u' }],
}
const second = {
  points: [
    { x: 200, y: 100 },
    { x: 300, y: 100 },
  ],
  unsurveyedLines: [{ key: 'v' }],
}

const offset = { x: 0, y: 0 }
const lineMarker: MapGrab = {
  kind: 'lineMarker',
  lineMarker: 'a',
  start: { shot: 0, position: 0.5, order: 0 },
  offset,
}
const unsurveyedLine = (key: string): MapGrab => ({
  kind: 'unsurveyedLine',
  unsurveyedLine: key,
  from: {
    line: {
      shot: 0,
      position: 0.5,
      offsetDistance: 0,
      offsetDirection: 0,
      direction: 45,
    },
    order: 0,
  },
  end: 'start',
  offset,
})

describe('dragShots', () => {
  const points = [...first.points, ...second.points]
  const segmentStarts = [0, 3]

  it.each([
    [
      'every segment’s for a line marker',
      lineMarker,
      { points, segmentStarts },
    ],
    [
      'the first’s for its unsurveyed line',
      unsurveyedLine('u'),
      { points: first.points, first: 0 },
    ],
    [
      'the second’s for its unsurveyed line',
      unsurveyedLine('v'),
      { points: second.points, first: 3 },
    ],
    [
      'none for an unsurveyed line no segment has',
      unsurveyedLine('gone'),
      { points: [] },
    ],
  ])('gives %s', (_, grab, expected) => {
    expect(dragShots(points, [first, second], segmentStarts, grab)).toEqual(
      expected,
    )
  })
})
