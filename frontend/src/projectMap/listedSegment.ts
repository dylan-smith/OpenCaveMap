import type { UnitSystem } from '../projects/api'
import type { ListedSegment } from '../segments/entry/denseRows'
import type { SegmentKeys } from '../segments/entry/rowFocus'
import { lengthText } from '../segments/readings'
import type { ProjectMapSegment } from './api'
import type { ItemId } from './itemId'
import { fromMetres } from './metres'
import { lineMarkerKey, unsurveyedLineKey } from './segmentMarks'

// The key of a station's row and of a shot's, made from its id, so it stays the same when the project map is read
// again.
function stationKey(id: number) {
  return `station-${id}`
}

function shotKey(id: number) {
  return `shot-${id}`
}

// The keys a segment is listed and drawn with (see listedSegment), without its readings.
export function segmentKeys(segment: ProjectMapSegment): SegmentKeys {
  return {
    stations: segment.stations.map(({ id }) => ({ key: stationKey(id) })),
    shots: segment.shots.map(({ id, lineMarkers, unsurveyedLines }) => ({
      key: shotKey(id),
      lineMarkers: lineMarkers.map((item) => ({ key: lineMarkerKey(item.id) })),
      unsurveyedLines: unsurveyedLines.map((item) => ({
        key: unsurveyedLineKey(item.id),
      })),
    })),
  }
}

// The name of the button of the row with this label, which moves the drawing to show its station or shot.
export function rowButtonName(label: string) {
  return `Show ${label} on the map`
}

// The id a line marker or an unsurveyed line is listed with, which is null for one added on the page, as in a draft.
function listedId(id: ItemId) {
  return typeof id === 'number' ? id : null
}

// A segment of the project map as the dense list shows it, with the values stored with that segment: its readings, in
// the project's unit system, rounded as the segment's own page rounds them. A line marker's and an unsurveyed line's
// key is the one it is drawn with (see segmentMarks).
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
      key: stationKey(station.id),
      depth: lengthText(station.depthReading, unitSystem),
      note: station.note ?? '',
      openWater: station.openWater,
      stationType: station.stationType,
    })),
    shots: segment.shots.map((shot) => ({
      key: shotKey(shot.id),
      distance: lengthText(shot.distanceReading, unitSystem),
      azimuth: String(shot.azimuth),
      type: shot.type,
      note: shot.note ?? '',
      lineMarkers: shot.lineMarkers.map((lineMarker) => ({
        ...lineMarker,
        id: listedId(lineMarker.id),
        key: lineMarkerKey(lineMarker.id),
        note: lineMarker.note ?? '',
      })),
      unsurveyedLines: shot.unsurveyedLines.map((line) => ({
        ...line,
        id: listedId(line.id),
        key: unsurveyedLineKey(line.id),
        offsetDistance: fromMetres(line.offsetDistance, unitSystem),
        note: line.note ?? '',
      })),
    })),
  }
}
