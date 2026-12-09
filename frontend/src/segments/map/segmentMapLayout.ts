import type { UnitSystem } from '../../projects/api'
import { fit } from './fitToBox'
import { roundScaleBar } from './scaleBar'
import { stationLabels } from './stationLabels'
import type { StationLabel } from './stationLabels'
import { stationPositions } from './stationPositions'
import type { Point, SegmentReadings } from './stationPositions'

// A station's dot's radius, and the size of the labels' and scale bar's text, in the drawing's units.
export const stationRadius = 5
export const fontSize = 14

// The space kept clear inside the drawing's edges: enough for a station's dot, or with labels or a scale bar, for a
// label beside a station at the edge and for the scale bar along the bottom.
const plainMargin = stationRadius * 3
const textMargin = 40

// The scale bar's distance from the drawing's left and bottom edges, its thickness, and the space between it and its
// text above it. It is at most a quarter of the drawing's width.
const barInset = 10
const barThickness = 3
const barTextGap = 4
const barShare = 1 / 4

// What a segment map can show besides its stations and shots, each off unless asked for: each station's label, and a
// scale bar in the readings' unit system.
export type SegmentMapOptions = {
  width: number
  height: number
  labels?: { segmentNumber: number }
  scaleBar?: { unitSystem: UnitSystem }
}

// Where a segment map draws everything, in its own units: each station that can be placed, the labels kept, and the
// scale bar (a bar from x along y, thickness high, with its text above it), or null when there is none.
export type SegmentMapLayout = {
  points: Point[]
  labels: StationLabel[]
  scaleBar: {
    text: string
    x: number
    y: number
    length: number
    thickness: number
    textY: number
  } | null
}

export function segmentMapLayout(
  readings: SegmentReadings,
  { width, height, labels, scaleBar }: SegmentMapOptions,
): SegmentMapLayout {
  const margin = labels || scaleBar ? textMargin : plainMargin
  const { points, scale } = fit(stationPositions(readings), {
    width,
    height,
    margin,
  })
  const bar =
    scaleBar && roundScaleBar(scale, width * barShare, scaleBar.unitSystem)
  const barY = height - barInset - barThickness
  return {
    points,
    labels: labels
      ? stationLabels(points, labels.segmentNumber, {
          width,
          height,
          fontSize,
          offset: stationRadius,
        })
      : [],
    scaleBar: bar
      ? {
          text: bar.text,
          x: barInset,
          y: barY,
          length: bar.length,
          thickness: barThickness,
          textY: barY - barTextGap,
        }
      : null,
  }
}
