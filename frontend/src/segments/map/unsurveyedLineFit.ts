import { fitToBox } from './fitToBox'
import type { Box, Reach } from './fitToBox'
import type { Point } from './stationPositions'
import {
  allInOnePlace,
  drawsShot,
  unsurveyedLinePlace,
} from './unsurveyedLinePlace'
import type { MapUnsurveyedLine } from './unsurveyedLinePlace'

// What fitting keeps in the box of each unsurveyed line off a shot drawn: its start, and the far end of its stub, fade
// included, which is one length in the drawing at every scale. With stations all in one place the drawing has no scale
// (see drawingScale), so a start is drawn on its shot, as placedUnsurveyedLines draws it.
function unsurveyedLineReaches(
  positions: Point[],
  lines: MapUnsurveyedLine[],
): Reach[] {
  const scale = allInOnePlace(positions) ? 0 : 1
  // Seen with y down, as the drawing is, and the readings' unit as its scale.
  const flipped = positions.map(({ x, y }) => ({ x, y: -y }))
  return lines.flatMap((line) => {
    if (!drawsShot(positions, line.shot)) {
      return []
    }
    const { start, end } = unsurveyedLinePlace(
      flipped[line.shot],
      flipped[line.shot + 1],
      line,
      scale,
    )
    const scaled = { x: start.x, y: -start.y }
    return [
      { scaled, fixed: { x: 0, y: 0 } },
      { scaled, fixed: { x: end.x - start.x, y: end.y - start.y } },
    ]
  })
}

// Fits the stations to the box inside its margin as fitToBox does, with every unsurveyed line off a shot drawn in it
// too: its start and the far end of its stub.
export function fitWithUnsurveyedLines(
  positions: Point[],
  lines: MapUnsurveyedLine[],
  box: Box,
): Point[] {
  return fitToBox(positions, box, unsurveyedLineReaches(positions, lines))
}
