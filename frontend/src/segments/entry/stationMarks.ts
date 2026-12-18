import { changeStation } from './segmentDraft'
import type { Draft } from './segmentDraft'

// What the surveyor marks on a station, each a yes or no of its own: whether it is in open water, and whether it is an
// end of line. Each is set by its item in a station's menu (see stationMarkItems).
export type StationMark = 'openWater' | 'endOfLine'

// An item of a station's menu that marks the station, or unmarks it: its wording, the mark it changes and the value
// choosing it sets.
export type StationMarkItem = {
  text: string
  mark: StationMark
  value: boolean
}

// What each mark is called in its item's wording, in the order the items are listed: open water first.
const markNames: [StationMark, string][] = [
  ['openWater', 'open water'],
  ['endOfLine', 'end of line'],
]

// The items a station's menu holds for its marks, in edit mode's row menu and map mode's station menu alike: for each
// mark, "Mark as …" on a station without it and "Unmark as …" on one with it.
export function stationMarkItems(
  station: Record<StationMark, boolean>,
): StationMarkItem[] {
  return markNames.map(([mark, name]) =>
    station[mark]
      ? { text: `Unmark as ${name}`, mark, value: false }
      : { text: `Mark as ${name}`, mark, value: true },
  )
}

// Marks a station, or unmarks it. The value the station has already leaves the draft as it was, the same object, so
// setting it is no change.
export function markStation(
  draft: Draft,
  key: string,
  mark: StationMark,
  value: boolean,
): Draft {
  return draft.stations.some(
    (station) => station.key === key && station[mark] !== value,
  )
    ? changeStation(draft, key, { [mark]: value })
    : draft
}
