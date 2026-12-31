import { describe, expect, it } from 'vitest'
import { lineMarkerDragged } from '../segments/map/lineMarkerDrag'
import type { MapGrab } from '../segments/map/mapPress'
import type { Point } from '../segments/map/stationPositions'
import { unsurveyedLineDragged } from '../segments/map/unsurveyedLineDrag'
import { ownSegment } from './segmentDrag'

// Two segments connected at (200, 100): the first is drawn east to it from (100, 100) and then south, and the second,
// whose first station is there, east from it. Each has a line marker and an unsurveyed line.
const segments = [
  {
    points: [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
    ],
    lineMarkers: [{ key: 'first' }],
    unsurveyedLines: [{ key: 'first' }],
  },
  {
    points: [
      { x: 200, y: 100 },
      { x: 300, y: 100 },
    ],
    lineMarkers: [{ key: 'second' }],
    unsurveyedLines: [{ key: 'second' }],
  },
]
const starts = [0, 3]

function grabOf(lineMarker: string) {
  return {
    kind: 'lineMarker',
    lineMarker,
    start: { shot: 0, position: 0.5, order: 0 },
    offset: { x: 0, y: 0 },
  } satisfies MapGrab
}

// An unsurveyed line taken by its start, at 10 drawing units to a metre.
const scale = 10
function lineGrabOf(unsurveyedLine: string) {
  return {
    kind: 'unsurveyedLine',
    unsurveyedLine,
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
    offset: { x: 0, y: 0 },
  } satisfies MapGrab
}

describe('ownSegment', () => {
  it.each([
    ['first', 0],
    ['second', 3],
  ])('gives where the stations of the %s segment start', (key, start) => {
    expect(ownSegment(segments, starts, grabOf(key)).start).toBe(start)
  })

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
      lineMarkerDragged(
        grab,
        pointer,
        ownSegment(segments, starts, grab).points,
      ),
    ).toEqual(expected)
  })

  it.each<[string, string, Point, Record<string, number> | undefined]>([
    [
      'beside another shot of its segment',
      'first',
      { x: 220, y: 175 },
      { shot: 1, position: 0.75, offsetDistance: 2, offsetDirection: 90 },
    ],
    [
      'off the connected point at the end of its own shot, though on another segment’s shot',
      'first',
      { x: 250, y: 100 },
      { shot: 0, position: 1, offsetDistance: 5, offsetDirection: 90 },
    ],
    [
      'off the connected point at the start of its own shot, though on the first segment’s shot',
      'second',
      { x: 150, y: 100 },
      { shot: 0, position: 0, offsetDistance: 5, offsetDirection: 270 },
    ],
    ['nowhere once no segment has it', 'gone', { x: 125, y: 100 }, undefined],
  ])('lets an unsurveyed line go %s', (_, key, pointer, expected) => {
    const grab = lineGrabOf(key)
    const { points } = ownSegment(segments, starts, grab)

    expect(unsurveyedLineDragged(grab, pointer, points, scale)?.to).toEqual(
      expected && { ...expected, direction: 45 },
    )
  })
})
