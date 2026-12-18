import { changeStation } from './segmentDraft'
import type { Draft } from './segmentDraft'

// What the surveyor marks on a station, each a yes or no of its own: whether it is in open water, and whether it is an
// end of line. Each is set by its item in a station's menu (see openWaterToggle and endOfLineToggle).
export type StationMark = 'openWater' | 'endOfLine'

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
