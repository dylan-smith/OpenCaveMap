import type { ShotType, StationType } from '../api'
import { stationTypes } from '../stationTypes'
import { crossedShotDirection } from './crossedShot'
import type { Point } from './stationPositions'
import {
  highlightedStationRadius,
  openWaterRadius,
  stationRadius,
} from './stationSizes'

// The font size of the bold label a segment map draws beside a station whose type has one (see stationTypes), such as
// a T's "T": about that of the placing guide's text, and larger when the station is highlighted, as its dot is.
const fontSize = 13
const highlightedFontSize = 18

// The space between the label and the dot or open-water disc it sits outside, and half the height of a bold capital,
// about 0.72 of its font size, as a fraction of that size. A one-letter label is about as wide as it is high.
const gap = 3
const halfGlyph = 0.36

// A label beside the station at points[station]: the middle of its glyph, and its font size, in the drawing's units.
export type StationLabel = {
  station: number
  x: number
  y: number
  fontSize: number
}

// A label's font size, and how far from its station the label's middle is: clear of the station's dot, or of its
// open-water disc when it has one, which is wider than any dot.
function labelSize(openWater: boolean, highlighted: boolean) {
  const size = highlighted ? highlightedFontSize : fontSize
  const cleared = openWater
    ? openWaterRadius
    : highlighted
      ? highlightedStationRadius
      : stationRadius
  return { fontSize: size, offset: cleared + gap + size * halfGlyph }
}

// The space a segment map keeps clear inside each edge of its drawing, in the drawing's units, so nothing drawn around
// a station is clipped: the largest is a highlighted label outside an open-water disc, whose corner is half its
// diagonal from its middle. It is the same whatever the stations are marked, so marking one never moves the map.
export const drawingMargin = (() => {
  const { fontSize: size, offset } = labelSize(true, true)
  return offset + size * halfGlyph * Math.SQRT2
})()

// The label beside the station at points[station], at a right angle to its crossed shot (see crossedShotDirection), on
// the left of that shot's direction of travel, so it never covers the line. It is east of the station when there is no
// such shot.
export function stationLabel(
  points: Point[],
  shots: { type: ShotType }[],
  station: number,
  { openWater, highlighted }: { openWater: boolean; highlighted: boolean },
): StationLabel {
  const along = crossedShotDirection(points, shots, station)
  const left = along === null ? { x: 1, y: 0 } : { x: along.y, y: -along.x }
  const { fontSize: size, offset } = labelSize(openWater, highlighted)
  const centre = points[station]
  return {
    station,
    x: centre.x + left.x * offset,
    y: centre.y + left.y * offset,
    fontSize: size,
  }
}

// The label of every station drawn at points whose type has one, with its text, the station highlighted among them, if
// any, drawn larger.
export function placedStationLabels(
  points: Point[],
  readings: {
    stations: { openWater: boolean; stationType: StationType }[]
    shots: { type: ShotType }[]
  },
  highlightedStation: number | null,
): (StationLabel & { text: string })[] {
  return points.flatMap((_, index) => {
    const { openWater, stationType } = readings.stations[index]
    const text = stationTypes[stationType].label
    return text === null
      ? []
      : [
          {
            ...stationLabel(points, readings.shots, index, {
              openWater,
              highlighted: index === highlightedStation,
            }),
            text,
          },
        ]
  })
}
