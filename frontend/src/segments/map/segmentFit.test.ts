import { describe, expect, it } from 'vitest'
import type { Box } from './fitToBox'
import { segmentFit } from './segmentFit'
import type { Point } from './stationPositions'
import { fitWithUnsurveyedLines } from './unsurveyedLineFit'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'

const box: Box = { width: 200, height: 100, margin: 10 }
const positions: Point[] = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
]
// A T halfway along the shot heading north, and the same line moved 2 north of the shot.
const placed: MapUnsurveyedLine = {
  key: 'line',
  shot: 0,
  position: 0.5,
  offsetDistance: 0,
  offsetDirection: 0,
  direction: 0,
}
const moved = { ...placed, offsetDistance: 2 }

const fitTo = (lines: MapUnsurveyedLine[]) =>
  fitWithUnsurveyedLines(positions, lines, box)

describe('segmentFit', () => {
  it.each<
    [
      string,
      MapUnsurveyedLine[],
      MapUnsurveyedLine[],
      boolean,
      Point[],
      boolean,
    ]
  >([
    ['no lines', [], [], true, fitTo([]), false],
    ['lines unchanged', [placed], [placed], true, fitTo([placed]), false],
    [
      'a line moved, still fitted to it as kept',
      [placed],
      [moved],
      true,
      fitTo([placed]),
      true,
    ],
    [
      'a line placed, still fitted to none',
      [],
      [placed],
      true,
      fitTo([]),
      true,
    ],
    [
      'a segment map that does not zoom, fitted to the lines given',
      [placed],
      [moved],
      false,
      fitTo([moved]),
      false,
    ],
  ])('fits %s', (_, kept, lines, zoomable, points, stale) => {
    expect(segmentFit(positions, kept, lines, box, zoomable)).toEqual({
      points,
      stale,
    })
  })
})
