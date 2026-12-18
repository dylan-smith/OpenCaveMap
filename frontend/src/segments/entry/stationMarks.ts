import type { StationType } from '../api'
import { allStationTypes, stationTypes } from '../stationTypes'
import { changeStation } from './segmentDraft'
import type { Draft, DraftStation } from './segmentDraft'

// What the surveyor marks on a station: whether it is in open water, and its station type, which open water is
// independent of. Each is set by an item in a station's menu (see stationMarkItems).
export type StationMarks = Pick<DraftStation, 'openWater' | 'stationType'>

// An item of a station's menu that marks the station, or unmarks it: its wording and the change choosing it makes.
export type StationMarkItem = {
  text: string
  change: Partial<StationMarks>
}

// The items a station's menu holds for its marks, in edit mode's row menu and map mode's station menu alike: open water
// first, then one for each station type with a menu name, in stationTypes' order, "Mark as …" on a station without it
// and "Unmark as …" on one with it.
export function stationMarkItems(station: StationMarks): StationMarkItem[] {
  return [
    station.openWater
      ? { text: 'Unmark as open water', change: { openWater: false } }
      : { text: 'Mark as open water', change: { openWater: true } },
    ...allStationTypes.flatMap((type) => {
      const name = stationTypes[type].menuName
      return name === null ? [] : [stationTypeItem(station, type, name)]
    }),
  ]
}

// "Mark as …" sets the station to the type, in place of any other, and "Unmark as …" sets it to none.
function stationTypeItem(
  station: StationMarks,
  type: StationType,
  name: string,
): StationMarkItem {
  return station.stationType === type
    ? { text: `Unmark as ${name}`, change: { stationType: 'none' } }
    : { text: `Mark as ${name}`, change: { stationType: type } }
}

// Marks a station, or unmarks it. A change to the values the station has already leaves the draft as it was, the same
// object, so making it is no change.
export function markStation(
  draft: Draft,
  key: string,
  change: Partial<StationMarks>,
): Draft {
  return draft.stations.some(
    (station) =>
      station.key === key &&
      ((change.openWater !== undefined &&
        station.openWater !== change.openWater) ||
        (change.stationType !== undefined &&
          station.stationType !== change.stationType)),
  )
    ? changeStation(draft, key, change)
    : draft
}
