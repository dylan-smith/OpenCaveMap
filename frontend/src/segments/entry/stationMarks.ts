import { changeStation } from './segmentDraft'
import type { Draft } from './segmentDraft'

// What the surveyor marks on a station, each a yes or no of its own: whether it is in open water, and whether it is an
// end of line. Each mark is set by its item in a station's menu, in either mode, and setting the value the station has
// already leaves the draft as it was, the same object, so it is no change.

// Marks a station as in open water, or unmarks it (see openWaterToggle).
export function markOpenWater(
  draft: Draft,
  key: string,
  openWater: boolean,
): Draft {
  return draft.stations.some(
    (station) => station.key === key && station.openWater !== openWater,
  )
    ? changeStation(draft, key, { openWater })
    : draft
}

// Marks a station as an end of line, or unmarks it (see endOfLineToggle).
export function markEndOfLine(
  draft: Draft,
  key: string,
  endOfLine: boolean,
): Draft {
  return draft.stations.some(
    (station) => station.key === key && station.endOfLine !== endOfLine,
  )
    ? changeStation(draft, key, { endOfLine })
    : draft
}
