import { useState } from 'react'
import type { SegmentMapHighlight } from '../map/SegmentMap'
import type { Draft } from './segmentDraft'

// The station or shot the segment map highlights for the row with this key. No row, or a row that has gone,
// highlights nothing.
export function mapHighlight(
  draft: Draft,
  rowKey: string | null,
): SegmentMapHighlight | undefined {
  const station = draft.stations.findIndex((row) => row.key === rowKey)
  if (station >= 0) {
    return { station }
  }
  const shot = draft.shots.findIndex((row) => row.key === rowKey)
  return shot >= 0 ? { shot } : undefined
}

// The key of the row for a station or shot on the segment map, or null where the draft has no such row.
export function mapTargetRow(
  draft: Draft,
  target: SegmentMapHighlight,
): string | null {
  const row =
    'station' in target
      ? draft.stations.at(target.station)
      : draft.shots.at(target.shot)
  return row?.key ?? null
}

// The row to highlight, on the form and on the segment map: the one the pointer is over, on either, wins over the one
// with focus, so pointing doesn't lose the focused row's place, which returns when the pointer leaves.
export function highlightedRow(
  focusedRow: string | null,
  pointedRow: string | null,
): string | null {
  return pointedRow ?? focusedRow
}

// Which station or shot row is highlighted, on the form and on the segment map. It has two sources: the row with
// focus, and the row the pointer is over or whose station or shot it is over on the map. It records focus, and never
// moves it: a row reports focus coming into it and leaving it, and moving between rows leaves one before coming into
// the next. The pointer is reported the same way, by the rows and by the segment map.
export function useRowFocus(draft: Draft | null) {
  const [focusedRow, setFocusedRow] = useState<string | null>(null)
  const [pointedRow, setPointedRow] = useState<string | null>(null)
  const row = highlightedRow(focusedRow, pointedRow)

  return {
    highlight: draft === null ? undefined : mapHighlight(draft, row),
    highlightedRow: row,
    rowFocused: setFocusedRow,
    rowBlurred: () => setFocusedRow(null),
    // A touch has no pointer that rests over a row, so it leaves the focused row's highlight as it is.
    rowPointed: (rowKey: string, pointerType: string) => {
      if (pointerType !== 'touch') {
        setPointedRow(rowKey)
      }
    },
    mapPointed: (target: SegmentMapHighlight) =>
      setPointedRow(draft === null ? null : mapTargetRow(draft, target)),
    pointerLeft: () => setPointedRow(null),
  }
}

export type RowFocus = ReturnType<typeof useRowFocus>
