import type { ShotType } from '../api'

// A segment's readings, as a segment map is drawn from them: each station's depth in order, whether each station is in
// open water, beside its depth, and each shot's distance, azimuth and type, where shots[i] runs from station i to
// station i + 1. A reading is null when it is missing, and NaN
// when what was typed isn't a number. Depths and distances only need to be in the same unit, whichever it is.
export type SegmentReadings = {
  depths: (number | null)[]
  openWater: boolean[]
  shots: { distance: number | null; azimuth: number | null; type: ShotType }[]
}

// The readings that place the stations. A shot's type changes how it is drawn, never where its stations lie.
export type PositionReadings = {
  depths: SegmentReadings['depths']
  shots: Pick<SegmentReadings['shots'][number], 'distance' | 'azimuth'>[]
}

// A station's position seen from above, x east and y north of the first station, in the readings' unit.
export type Point = { x: number; y: number }

function readable(reading: number | null | undefined): reading is number {
  return reading !== null && reading !== undefined && Number.isFinite(reading)
}

// Where each station lies, from the first station up to the first shot that can't be placed: one with a missing or
// unreadable distance or azimuth, or a station at either end with no readable depth. Azimuths are drawn as recorded,
// with no correction for declination. A shot's horizontal length is its distance shortened by the depth change
// between its stations, and is zero when that change is more than the distance, which no real shot can have.
export function stationPositions(readings: PositionReadings): Point[] {
  if (readings.depths.length === 0) {
    return []
  }
  const positions: Point[] = [{ x: 0, y: 0 }]
  for (const [index, { distance, azimuth }] of readings.shots.entries()) {
    const from = readings.depths[index]
    const to = readings.depths[index + 1]
    if (
      !readable(distance) ||
      !readable(azimuth) ||
      !readable(from) ||
      !readable(to)
    ) {
      break
    }
    const length = Math.sqrt(Math.max(0, distance ** 2 - (to - from) ** 2))
    const radians = (azimuth * Math.PI) / 180
    const last = positions[index]
    positions.push({
      x: last.x + length * Math.sin(radians),
      y: last.y + length * Math.cos(radians),
    })
  }
  return positions
}
