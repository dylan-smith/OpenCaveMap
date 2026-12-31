import { useState } from 'react'
import { hovers } from '../segments/map/pointerTarget'
import type { SegmentMapTarget } from '../segments/map/pointerTarget'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import type { ProjectMapSegment } from './api'
import type { SpotOf } from './connectedSpots'
import type { SegmentSelection } from './segmentSelection'
import {
  drawnHighlights,
  listedTarget,
  targetRow,
  targetText,
} from './segmentTarget'
import type { SegmentTarget } from './segmentTarget'

// What is hovered: a row of the list, by its key, or something on the drawing, by its segment's id and what it is on
// that segment.
type Hover = { row: string } | { segmentId: number; target: SegmentMapTarget }

// What the pointer hovers on the project map page, and what that highlights. rowFocus ties the list of the selected
// segment to it, as useRowFocus does map mode's: the row hovered, itself or by what the pointer is over on the drawing
// (see listedTarget), is highlighted, and mapHoveredRow is the one hovered on the drawing, for the list to scroll to.
// highlights are what the drawing highlights for that row, by segment id (see drawnHighlights). targetHovered takes
// what the pointer comes over on the drawing, and selects the segment the list shows for it, which stays selected once
// hoverEnded says the pointer has left. tooltip is what the drawing's tooltip says of what the pointer is over on it,
// and undefined for none, as while popupOpen. Once another segment is selected under a pointer that rests on the
// drawing, as from the keyboard, what it is over is neither highlighted nor worded. selection is null while there is
// no segment to list.
export function useMapFocus(
  selection: SegmentSelection | null,
  spotOf: SpotOf,
  segmentSelected: (segmentId: number) => void,
  popupOpen: boolean,
) {
  const [hover, setHover] = useState<Hover | null>(null)
  const hoverEnded = () => setHover(null)
  const rowHovered = (row: string, pointerType: string) => {
    if (hovers(pointerType)) {
      setHover({ row })
    }
  }
  const targetHovered = ({ segment, target }: SegmentTarget) => {
    setHover({ segmentId: segment.id, target })
    if (selection !== null) {
      const listed = listedTarget(
        { segment, target },
        selection.selected.id,
        spotOf,
      )
      segmentSelected(listed.segment.id)
    }
  }

  if (selection === null) {
    return {
      rowFocus: {
        highlightedRow: null,
        mapHoveredRow: null,
        rowHovered,
        hoverEnded,
      },
      highlights: new Map<number, SegmentMapHighlight>(),
      tooltip: undefined,
      targetHovered,
      hoverEnded,
    }
  }

  const { segments, selected, unitSystem } = selection
  const pointedAt = targetOf(hover, segments)
  const listed = pointedAt && listedTarget(pointedAt, selected.id, spotOf)
  const hoveredTarget = listed?.segment.id === selected.id ? pointedAt : null
  const mapHoveredRow = hoveredTarget && listed && targetRow(listed)
  const highlightedRow = hover && 'row' in hover ? hover.row : mapHoveredRow

  return {
    rowFocus: { highlightedRow, mapHoveredRow, rowHovered, hoverEnded },
    highlights: drawnHighlights(selected, highlightedRow, spotOf),
    tooltip:
      hoveredTarget === null || popupOpen
        ? undefined
        : targetText(hoveredTarget, unitSystem, spotOf),
    targetHovered,
    hoverEnded,
  }
}

// What is hovered on the drawing, or null for a row or nothing, or once its segment has gone.
function targetOf(
  hover: Hover | null,
  segments: ProjectMapSegment[],
): SegmentTarget | null {
  if (hover === null || 'row' in hover) {
    return null
  }
  const segment = segments.find(({ id }) => id === hover.segmentId)
  return segment ? { segment, target: hover.target } : null
}
