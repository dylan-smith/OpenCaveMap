import { useState } from 'react'
import type { SegmentMapHighlight } from '../map/SegmentMap'
import type { Draft } from './segmentDraft'

// The station or shot the segment map highlights while the row with this key has focus. Nothing has focus, or a row
// that has gone, highlights nothing.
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

// Which station or shot row has focus, so the segment map can highlight it. It records focus, and never moves it: a
// row reports focus coming into it and leaving it, and moving between rows leaves one before coming into the next.
export function useRowFocus(draft: Draft | null) {
  const [focusedRow, setFocusedRow] = useState<string | null>(null)

  return {
    highlight: draft === null ? undefined : mapHighlight(draft, focusedRow),
    rowFocused: setFocusedRow,
    rowBlurred: () => setFocusedRow(null),
  }
}

export type RowFocus = ReturnType<typeof useRowFocus>
