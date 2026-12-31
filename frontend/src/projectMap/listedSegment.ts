import type { UnitSystem } from '../projects/api'
import type { ListedSegment } from '../segments/entry/denseRows'
import { lengthText } from '../segments/readings'
import type { ProjectMapSegment } from './api'

// A segment of the project map as the dense list shows it, with the values stored with that segment: its readings, in
// the project's unit system, rounded as the segment's own page rounds them. A row's key is made from its station's or
// shot's id, so it stays the same when the project map is read again.
export function listedSegment(
  segment: ProjectMapSegment,
  unitSystem: UnitSystem,
): ListedSegment {
  return {
    number: segment.number,
    unitSystem,
    surveyDate: segment.surveyDate ?? '',
    name: segment.name ?? '',
    note: segment.note ?? '',
    stations: segment.stations.map((station) => ({
      key: `station-${station.id}`,
      depth: lengthText(station.depthReading, unitSystem),
      note: station.note ?? '',
      openWater: station.openWater,
      stationType: station.stationType,
    })),
    shots: segment.shots.map((shot) => ({
      key: `shot-${shot.id}`,
      distance: lengthText(shot.distanceReading, unitSystem),
      azimuth: String(shot.azimuth),
      type: shot.type,
      note: shot.note ?? '',
    })),
  }
}
