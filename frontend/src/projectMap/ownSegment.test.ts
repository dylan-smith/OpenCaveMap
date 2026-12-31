import { describe, expect, it } from 'vitest'
import type { MapGrab } from '../segments/map/mapPress'
import { ownSegment } from './ownSegment'

// Two segments connected at (200, 100), each with a line marker and an unsurveyed line.
const first = {
  points: [
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 200, y: 200 },
  ],
  lineMarkers: [{ key: 'a' }],
  unsurveyedLines: [{ key: 'u' }],
}
const second = {
  points: [
    { x: 200, y: 100 },
    { x: 300, y: 100 },
  ],
  lineMarkers: [{ key: 'b' }],
  unsurveyedLines: [{ key: 'v' }],
}

const offset = { x: 0, y: 0 }
const lineMarker = (key: string): MapGrab => ({
  kind: 'lineMarker',
  lineMarker: key,
  start: { shot: 0, position: 0.5, order: 0 },
  offset,
})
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

describe('ownSegment', () => {
  it.each([
    ['the first for its line marker', lineMarker('a'), first.points, 0],
    ['the second for its line marker', lineMarker('b'), second.points, 3],
    ['the first for its unsurveyed line', unsurveyedLine('u'), first.points, 0],
    [
      'the second for its unsurveyed line',
      unsurveyedLine('v'),
      second.points,
      3,
    ],
    ['none for a line marker no segment has', lineMarker('gone'), [], 0],
    ['none for an unsurveyed line no segment has', unsurveyedLine('a'), [], 0],
  ])('gives %s', (_, grab, points, start) => {
    expect(ownSegment([first, second], [0, 3], grab)).toEqual({ points, start })
  })
})
