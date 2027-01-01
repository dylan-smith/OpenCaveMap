import type { UnitSystem } from '../projects/api'
import {
  mapHighlight,
  mapTargetRow,
  mapTargetText,
} from '../segments/entry/rowFocus'
import type { SegmentMapTarget } from '../segments/map/pointerTarget'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import type { ProjectMapSegment } from './api'
import type { SpotOf } from './connectedSpots'
import { listedSegment, segmentKeys } from './listedSegment'

// What the pointer is over on the project map: the segment it belongs to, and what it is on that segment, a station or
// a shot by its position along it.
export type SegmentTarget = {
  segment: ProjectMapSegment
  target: SegmentMapTarget
}

// What the pointer is over, or a menu or panel is open on, as it is still named once the project map is read again: a
// station or a shot by its segment's id and its position along it, and a line marker or an unsurveyed line by its key
// alone, with the id of the segment it was last on.
export type TargetPlace = { segmentId: number; target: SegmentMapTarget }

// What is at the place among the segments, or null for no place, or once its segment, or the item on it, has gone. A
// line marker or an unsurveyed line is found on whichever segment has it now, as one moved to another segment's shot goes
// back when that isn't saved.
export function foundTarget(
  place: TargetPlace | null,
  segments: ProjectMapSegment[],
): SegmentTarget | null {
  if (place === null) {
    return null
  }
  const { segmentId, target } = place
  const segment = segments.find(
    (item) =>
      (item.id === segmentId ||
        'lineMarker' in target ||
        'unsurveyedLine' in target) &&
      targetRow({ segment: item, target }) !== null,
  )
  return segment ? { segment, target } : null
}

// What the list shows for what the pointer is over, whose segment is the one to select: at a connected spot, the
// selected segment's station there, or the lowest-numbered segment's when the selected one has none there, and anything
// else as it is.
export function listedTarget(
  { segment, target }: SegmentTarget,
  selectedId: number,
  spotOf: SpotOf,
): SegmentTarget {
  if (!('station' in target)) {
    return { segment, target }
  }
  const { stations } = spotOf({ segment, station: target.station })
  const listed =
    stations.find((station) => station.segment.id === selectedId) ?? stations[0]
  return { segment: listed.segment, target: { station: listed.station } }
}

// The key of the row the list highlights for what it shows (see listedTarget): a station's or a shot's own, and for a
// line marker or an unsurveyed line its shot's.
export function targetRow({ segment, target }: SegmentTarget) {
  return mapTargetRow(segmentKeys(segment), target)
}

// The station or shot of the segment whose row has this key, or undefined for no row, or one it doesn't have.
export function rowStationOrShot(
  segment: ProjectMapSegment,
  rowKey: string | null,
) {
  return mapHighlight(segmentKeys(segment), rowKey)
}

// What the drawing highlights for the selected segment's row with this key, by the id of each segment it is drawn on:
// its shot, or its station with every other station at the same spot, as they are drawn on top of each other. No row, or
// one the segment doesn't have, highlights nothing.
export function drawnHighlights(
  selected: ProjectMapSegment,
  rowKey: string | null,
  spotOf: SpotOf,
): Map<number, SegmentMapHighlight> {
  const highlight = rowStationOrShot(selected, rowKey)
  if (highlight === undefined) {
    return new Map()
  }
  if ('shot' in highlight) {
    return new Map([[selected.id, highlight]])
  }
  const { stations } = spotOf({ segment: selected, ...highlight })
  return new Map(
    stations.map(({ segment, station }) => [segment.id, { station }]),
  )
}

// What the project map's tooltip says for what the pointer is over, worded as a segment map words it (see
// mapTargetText): at a connected spot a line for each station there, lower segment number first, with that station's
// own marks and depth, and one line for anything else.
export function targetText(
  { segment, target }: SegmentTarget,
  unitSystem: UnitSystem,
  spotOf: SpotOf,
) {
  const items: SegmentTarget[] =
    'station' in target
      ? spotOf({ segment, station: target.station }).stations.map((at) => ({
          segment: at.segment,
          target: { station: at.station },
        }))
      : [{ segment, target }]
  return items
    .flatMap((item) => {
      const row = targetRow(item)
      const listed = listedSegment(item.segment, unitSystem)
      return (row !== null && mapTargetText(listed, item.target, row)) || []
    })
    .join('\n')
}
