import { describe, expect, it } from 'vitest'
import { lineMarkerDragged } from '../segments/map/lineMarkerDrag'
import type { MapGrab } from '../segments/map/mapPress'
import type { Point } from '../segments/map/stationPositions'
import { ownSegmentPoints } from './segmentDrag'

// Two segments connected at (200, 100): the first is drawn east to it from (100, 100) and then south, and the second,
// whose first station is there, east from it. Each has a line marker.
const segments = [
  {
    points: [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
    ],
    lineMarkers: [{ key: 'first' }],
    unsurveyedLines: [],
  },
  {
    points: [
      { x: 200, y: 100 },
      { x: 300, y: 100 },
    ],
    lineMarkers: [{ key: 'second' }],
    unsurveyedLines: [],
  },
]

function grabOf(lineMarker: string) {
  return {
    kind: 'lineMarker',
    lineMarker,
    start: { shot: 0, position: 0.5, order: 0 },
    offset: { x: 0, y: 0 },
  } satisfies MapGrab
}

describe('ownSegmentPoints', () => {
  it.each<[string, string, Point, { shot: number; position: number } | null]>([
    [
      'along its own shot',
      'first',
      { x: 125, y: 100 },
      { shot: 0, position: 0.25 },
    ],
    [
      'onto another shot of its segment',
      'first',
      { x: 200, y: 175 },
      { shot: 1, position: 0.75 },
    ],
    [
      'no further than the connected point, on another segment’s shot from there',
      'first',
      { x: 250, y: 100 },
      { shot: 0, position: 1 },
    ],
    [
      'along its own shot, by its place on its own segment, not the first drawn',
      'second',
      { x: 250, y: 100 },
      { shot: 0, position: 0.5 },
    ],
    [
      'no further than the connected point, on the first segment’s shot to there',
      'second',
      { x: 150, y: 100 },
      { shot: 0, position: 0 },
    ],
    ['nowhere once no segment has it', 'gone', { x: 125, y: 100 }, null],
  ])('lets a line marker go %s', (_, key, pointer, expected) => {
    const grab = grabOf(key)

    expect(
      lineMarkerDragged(grab, pointer, ownSegmentPoints(segments, grab)),
    ).toEqual(expected)
  })
})
