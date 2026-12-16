import { useState } from 'react'
import { hovers } from '../map/pointerTarget'
import type { SegmentMapHighlight } from '../map/SegmentMap'
import { rowText } from './denseRows'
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

// The row to highlight, on the form and on the segment map: the one hovered, on either, wins over the one with focus,
// so pointing doesn't lose the focused row's place, which returns when the pointer leaves. The row of a shot whose
// shot type menu is open wins over both, so the shot a choice applies to stays picked out once the pointer is on the
// menu.
export function highlightedRow(
  focusedRow: string | null,
  hoveredRow: string | null,
  menuRow: string | null,
): string | null {
  return menuRow ?? hoveredRow ?? focusedRow
}

// Which station or shot row is highlighted, on the form and on the segment map. It has three sources: the row with
// focus, the row hovered, itself or by its station or shot on the map, and menuRow, the row of the shot whose shot
// type menu is open (see useShotTypeMenu), or null. While that menu is open the segment map shows no tooltip. It
// records focus, and never moves it: a row reports focus coming into it and leaving it, and moving between rows leaves
// one before coming into the next. Hover is reported the same way, by the rows and by the segment map. mapHoveredRow
// is the row hovered by its station or shot on the map, which a list of rows can scroll to: one hovered itself is
// under the pointer already.
export function useRowFocus(draft: Draft | null, menuRow: string | null) {
  const [focusedRow, setFocusedRow] = useState<string | null>(null)
  const [hover, setHover] = useState<{ row: string; onMap: boolean } | null>(
    null,
  )
  const row = highlightedRow(focusedRow, hover?.row ?? null, menuRow)
  const mapHoveredRow = hover?.onMap ? hover.row : null

  return {
    highlight: draft === null ? undefined : mapHighlight(draft, row),
    highlightedRow: row,
    mapHoveredRow,
    // The segment map's tooltip, for a station or shot hovered on it.
    mapTooltip:
      draft === null || menuRow !== null
        ? undefined
        : rowText(draft, mapHoveredRow),
    rowFocused: setFocusedRow,
    rowBlurred: () => setFocusedRow(null),
    // A touch leaves the focused row's highlight as it is (see hovers).
    rowHovered: (rowKey: string, pointerType: string) => {
      if (hovers(pointerType)) {
        setHover({ row: rowKey, onMap: false })
      }
    },
    mapHovered: (target: SegmentMapHighlight) => {
      const mapRow = draft === null ? null : mapTargetRow(draft, target)
      setHover(mapRow === null ? null : { row: mapRow, onMap: true })
    },
    hoverEnded: () => setHover(null),
  }
}

export type RowFocus = ReturnType<typeof useRowFocus>
