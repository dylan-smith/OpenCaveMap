import type { ShotType, StationType } from '../api'
import { stationTypes } from '../stationTypes'
import { crossedShotDirection } from './endOfLineBar'
import type { Point } from './stationPositions'
import {
  highlightedStationRadius,
  openWaterRadius,
  stationRadius,
} from './stationSizes'

// The font size of the bold "T" a segment map draws beside a T station, about that of the placing guide's text, and
// larger when the station is highlighted, as its dot is.
const tFontSize = 13
const highlightedTFontSize = 18

// The space between the "T" and the dot or open-water disc it sits outside, and half the height of a bold "T", whose
// cap height is about 0.72 of its font size, as a fraction of that size. Its width is about the same.
const gap = 3
const halfGlyph = 0.36

// The "T" beside a T station, at points[station]: the middle of its glyph, the baseline its text sits on, and its font
// size, all in the drawing's units.
export type TLabel = {
  station: number
  x: number
  y: number
  baseline: number
  fontSize: number
}

// How far from its station the middle of the "T" is: clear of the station's dot, or of its open-water disc when it has
// one, which is wider than any dot.
function tOffset(openWater: boolean, highlighted: boolean) {
  const fontSize = highlighted ? highlightedTFontSize : tFontSize
  const cleared = openWater
    ? openWaterRadius
    : highlighted
      ? highlightedStationRadius
      : stationRadius
  return cleared + gap + fontSize * halfGlyph
}

// The "T" beside the station at points[station], at a right angle to the shot an end-of-line bar would cross there, on
// the left of that shot's direction of travel (see crossedShotDirection), so it never covers the line. It is east of
// the station when there is no such shot.
export function tLabel(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
  { openWater, highlighted }: { openWater: boolean; highlighted: boolean },
): TLabel {
  const along = crossedShotDirection(points, shots, station)
  const left = along === null ? { x: 1, y: 0 } : { x: along.y, y: -along.x }
  const offset = tOffset(openWater, highlighted)
  const fontSize = highlighted ? highlightedTFontSize : tFontSize
  const centre = points[station]
  const y = centre.y + left.y * offset
  return {
    station,
    x: centre.x + left.x * offset,
    y,
    baseline: y + fontSize * halfGlyph,
    fontSize,
  }
}

// Whether a station of the type has a label beside its dot (see stationTypes), as a T's "T" is.
const labelled = (stationType: StationType) =>
  stationTypes[stationType].label !== null

// The label of every station drawn at points whose type has one, with its text, the station highlighted among them, if
// any, drawn larger.
export function placedTLabels(
  points: Point[],
  readings: {
    stations: { openWater: boolean; stationType: StationType }[]
    shots: { type: ShotType }[]
  },
  highlightedStation: number | null,
): (TLabel & { text: string })[] {
  return points.flatMap((_, index) => {
    const { openWater, stationType } = readings.stations[index]
    const text = stationTypes[stationType].label
    return text === null
      ? []
      : [
          {
            ...tLabel(points, readings.shots, index, {
              openWater,
              highlighted: index === highlightedStation,
            }),
            text,
          },
        ]
  })
}

// The space a segment map keeps clear inside each edge of its drawing, in the drawing's units, so nothing drawn around
// a station is clipped: its open-water disc, and the "T" beside a T station, highlighted or not, as the drawing isn't
// fitted again when the highlight moves. A corner of the "T" is half its diagonal from its middle.
export function drawingMargin(
  stations: { openWater: boolean; stationType: StationType }[],
) {
  return Math.max(
    openWaterRadius,
    ...stations
      .filter(({ stationType }) => labelled(stationType))
      .map(
        ({ openWater }) =>
          tOffset(openWater, true) +
          highlightedTFontSize * halfGlyph * Math.SQRT2,
      ),
  )
}
