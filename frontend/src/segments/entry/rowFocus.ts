import { useState } from 'react'
import { byTarget, hovers } from '../map/pointerTarget'
import type { SegmentMapTarget } from '../map/pointerTarget'
import type { SegmentMapHighlight } from '../map/SegmentMap'
import { rowText } from './denseRows'
import type { ListedSegment } from './denseRows'
import { lineMarkerText } from './lineMarkerWording'
import type { Draft } from './segmentDraft'
import type { ShotList } from './shotItems'
import { unsurveyedLineText } from './unsurveyedLineWording'

type Keyed = { key: string }

// The keys of a segment's rows, and of what is on and off its shots, which a draft and a listed segment have.
export type SegmentKeys = {
  stations: Keyed[]
  shots: (Keyed & Record<ShotList, Keyed[]>)[]
}

// The station or shot the segment map highlights for the row with this key. No row, or a row that has gone,
// highlights nothing.
export function mapHighlight(
  segment: SegmentKeys,
  rowKey: string | null,
): SegmentMapHighlight | undefined {
  const station = segment.stations.findIndex((row) => row.key === rowKey)
  if (station >= 0) {
    return { station }
  }
  const shot = segment.shots.findIndex((row) => row.key === rowKey)
  return shot >= 0 ? { shot } : undefined
}

// The key of the row for a station or shot on the segment map, or of the shot a line marker is on or an unsurveyed
// line is off, or null where the segment has no such row.
export function mapTargetRow(
  segment: SegmentKeys,
  target: SegmentMapTarget,
): string | null {
  const shotRowWith = (list: ShotList, key: string) =>
    segment.shots.find((shot) => shot[list].some((item) => item.key === key))
      ?.key ?? null
  return byTarget(target, {
    station: (station) => segment.stations.at(station)?.key ?? null,
    shot: (shot) => segment.shots.at(shot)?.key ?? null,
    lineMarker: (lineMarker) => shotRowWith('lineMarkers', lineMarker),
    unsurveyedLine: (line) => shotRowWith('unsurveyedLines', line),
  })
}

// The row to highlight, on the form and on the segment map: the one hovered, on either, wins over the one with focus,
// so pointing doesn't lose the focused row's place, which returns when the pointer leaves. The row of a station or shot
// whose menu, or of a shot whose line marker's or unsurveyed line's panel, is open wins over both, so the row a choice
// applies to stays picked out once the pointer is on the menu or panel.
export function highlightedRow(
  focusedRow: string | null,
  hoveredRow: string | null,
  menuRow: string | null,
): string | null {
  return menuRow ?? hoveredRow ?? focusedRow
}

// What the segment map's tooltip says for what the pointer is over on it, whose row is row (see mapTargetRow): a line
// marker or an unsurveyed line words itself, and a station or shot its row.
export function mapTargetText(
  segment: ListedSegment,
  target: SegmentMapTarget,
  row: string,
) {
  return byTarget(target, {
    station: () => rowText(segment, row),
    shot: () => rowText(segment, row),
    lineMarker: (lineMarker) => lineMarkerText(segment, lineMarker),
    unsurveyedLine: (line) => unsurveyedLineText(segment, line),
  })
}

// Which station or shot row is highlighted, on the form and on the segment map. It has three sources: the row with
// focus, the row hovered, itself or by its station or shot on the map or by a line marker on its shot or an unsurveyed
// line off it, and menuRow, the row of the station or shot whose menu is open, or of the shot whose line marker's or
// unsurveyed line's panel is open (see useShotMenu, useStationMenu, useLineMarkerPanel and useUnsurveyedLinePanel), or
// null. While one is open the segment map shows no tooltip. Otherwise it words the station, shot, line marker or
// unsurveyed line hovered on it (see mapTargetText). It records focus, and never moves it: a row reports focus coming
// into it and leaving it, and moving between rows leaves one before coming into the next. Hover is reported the same
// way, by the rows and by the segment map. mapHoveredRow is the row hovered by its station or shot on the map, which a
// list of rows can scroll to: one hovered itself is under the pointer already.
export function useRowFocus(draft: Draft | null, menuRow: string | null) {
  const [focusedRow, setFocusedRow] = useState<string | null>(null)
  // target is what is hovered on the map, which row stands for, or null for a row hovered itself.
  const [hover, setHover] = useState<{
    row: string
    target: SegmentMapTarget | null
  } | null>(null)
  const row = highlightedRow(focusedRow, hover?.row ?? null, menuRow)
  const mapHoveredRow = hover?.target ? hover.row : null

  return {
    highlight: draft === null ? undefined : mapHighlight(draft, row),
    highlightedRow: row,
    mapHoveredRow,
    // The segment map's tooltip, for what is hovered on it.
    mapTooltip:
      draft === null || menuRow !== null || !hover?.target
        ? undefined
        : mapTargetText(draft, hover.target, hover.row),
    rowFocused: setFocusedRow,
    rowBlurred: () => setFocusedRow(null),
    // A touch leaves the focused row's highlight as it is (see hovers).
    rowHovered: (rowKey: string, pointerType: string) => {
      if (hovers(pointerType)) {
        setHover({ row: rowKey, target: null })
      }
    },
    mapHovered: (target: SegmentMapTarget) => {
      const mapRow = draft === null ? null : mapTargetRow(draft, target)
      setHover(mapRow === null ? null : { row: mapRow, target })
    },
    hoverEnded: () => setHover(null),
  }
}

export type RowFocus = ReturnType<typeof useRowFocus>
