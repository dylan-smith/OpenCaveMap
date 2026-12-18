import { describe, expect, it } from 'vitest'
import {
  drawingScale,
  placedUnsurveyedLines,
  unsurveyedLinePlace,
  unsurveyedLineStub,
} from './unsurveyedLinePlace'

// The drawing's y runs down, so north is towards the top of it. Every shot here starts at the origin, the scale is 10
// drawing units to one of the readings', and the stub is unsurveyedLineStub long.
const origin = { x: 100, y: 100 }
const stub = unsurveyedLineStub
const diagonal = stub / Math.SQRT2

describe('unsurveyedLinePlace', () => {
  it.each([
    [
      'halfway along a shot east, 3 north of it, heading north',
      { x: 200, y: 100 },
      { position: 0.5, offsetDistance: 3, offsetDirection: 0, direction: 0 },
      { start: { x: 150, y: 70 }, end: { x: 150, y: 70 - stub } },
    ],
    [
      'a T: on the shot, the offset direction changing nothing, heading south',
      { x: 200, y: 100 },
      {
        position: 0.5,
        offsetDistance: 0,
        offsetDirection: 123,
        direction: 180,
      },
      { start: { x: 150, y: 100 }, end: { x: 150, y: 100 + stub } },
    ],
    [
      'opposite the station the shot runs from, 2 west of it, heading south-west',
      { x: 200, y: 100 },
      { position: 0, offsetDistance: 2, offsetDirection: 270, direction: 225 },
      {
        start: { x: 80, y: 100 },
        end: { x: 80 - diagonal, y: 100 + diagonal },
      },
    ],
    [
      'opposite the station the shot runs to, 1 east of it, heading east',
      { x: 100, y: 0 },
      { position: 1, offsetDistance: 1, offsetDirection: 90, direction: 90 },
      { start: { x: 110, y: 0 }, end: { x: 110 + stub, y: 0 } },
    ],
    // The rows below are the line in the first row after its shot's readings are corrected (ADR 0005): it stays 3
    // north of the point halfway along the shot, and still heads north.
    [
      'its shot made longer',
      { x: 300, y: 100 },
      { position: 0.5, offsetDistance: 3, offsetDirection: 0, direction: 0 },
      { start: { x: 200, y: 70 }, end: { x: 200, y: 70 - stub } },
    ],
    [
      'its shot turned to run south',
      { x: 100, y: 200 },
      { position: 0.5, offsetDistance: 3, offsetDirection: 0, direction: 0 },
      { start: { x: 100, y: 120 }, end: { x: 100, y: 120 - stub } },
    ],
  ])('%s', (_, to, line, expected) => {
    const place = unsurveyedLinePlace(origin, to, line, 10)

    expect(place.start.x).toBeCloseTo(expected.start.x)
    expect(place.start.y).toBeCloseTo(expected.start.y)
    expect(place.end.x).toBeCloseTo(expected.end.x)
    expect(place.end.y).toBeCloseTo(expected.end.y)
  })

  // Every station drawn in one place gives no scale (see drawingScale), so the offset collapses and the line starts on
  // the shot, as a T would, with its stub still drawn in its direction.
  it('starts on its point on the shot when there is no scale', () => {
    expect(
      unsurveyedLinePlace(
        origin,
        origin,
        { position: 0.5, offsetDistance: 3, offsetDirection: 0, direction: 90 },
        0,
      ),
    ).toEqual({ start: origin, end: { x: 100 + stub, y: 100 } })
  })
})

describe('drawingScale', () => {
  it.each([
    [
      'from the station farthest from the first',
      [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 4, y: 0 },
      ],
      [
        { x: 10, y: 10 },
        { x: 10, y: 0 },
        { x: 50, y: 10 },
      ],
      10,
    ],
    [
      'past a shot of no length',
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 3, y: 4 },
      ],
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 6, y: 8 },
      ],
      2,
    ],
    [
      'none with every station in one place',
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      [
        { x: 50, y: 50 },
        { x: 50, y: 50 },
      ],
      0,
    ],
    ['none with no station drawn', [], [], 0],
  ])('%s', (_, positions, drawn, scale) => {
    expect(drawingScale(positions, drawn)).toBe(scale)
  })
})

describe('placedUnsurveyedLines', () => {
  it('places each line off a drawn shot, in the order given, with its order off its shot, and leaves out one off a shot not drawn', () => {
    const points = [origin, { x: 200, y: 100 }, { x: 200, y: 0 }]
    const line = { offsetDistance: 0, offsetDirection: 0, direction: 90 }

    expect(
      placedUnsurveyedLines(points, 10, [
        { key: 'b', shot: 1, position: 0.5, ...line },
        { key: 'gone', shot: 2, position: 0.5, ...line },
        { key: 'a', shot: 0, position: 0, ...line },
        { key: 'c', shot: 1, position: 0, ...line },
      ]),
    ).toEqual([
      {
        key: 'b',
        from: { line: { shot: 1, position: 0.5, ...line }, order: 0 },
        start: { x: 200, y: 50 },
        end: { x: 200 + stub, y: 50 },
      },
      {
        key: 'a',
        from: { line: { shot: 0, position: 0, ...line }, order: 0 },
        start: origin,
        end: { x: 100 + stub, y: 100 },
      },
      {
        key: 'c',
        from: { line: { shot: 1, position: 0, ...line }, order: 1 },
        start: { x: 200, y: 100 },
        end: { x: 200 + stub, y: 100 },
      },
    ])
  })
})
