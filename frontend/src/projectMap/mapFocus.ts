import { useState } from 'react'
import type { UnitSystem } from '../projects/api'
import { hovers } from '../segments/map/pointerTarget'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import type { ProjectMapSegment } from './api'
import type { ConnectedSpots } from './connectedSpots'
import {
  drawnHighlights,
  foundTarget,
  listedTarget,
  targetRow,
  targetText,
} from './segmentTarget'
import type { SegmentTarget, TargetPlace } from './segmentTarget'

// What is hovered: a row of the list, by its key, or something on the drawing.
type Hover = { row: string } | TargetPlace

// What the pointer hovers on the project map page, and what that highlights. popup is the item a menu or panel is open
// on, or null for none, and wins over what is hovered. rowFocus ties the list of the selected segment to them, as
// useRowFocus does map mode's: the row hovered, itself or by what the pointer is over on the drawing (see listedTarget),
// is highlighted, and mapHoveredRow is the row of popup or of what is hovered on the drawing, for the list to scroll to.
// highlights are what the drawing highlights for that row, by segment id (see drawnHighlights). targetSelected selects
// the segment the list shows for an item of the drawing. targetHovered takes what the pointer comes over on the drawing,
// and selects its segment too, which stays selected once hoverEnded says the pointer has left. tooltip is what the
// drawing's tooltip says of what the pointer is over on it, and undefined for none, as while popup is open. selection is
// null while there is no segment to list.
export function useMapFocus(
  selection: {
    segments: ProjectMapSegment[]
    selected: ProjectMapSegment
    unitSystem: UnitSystem
  } | null,
  spotOf: ConnectedSpots['spotOf'],
  segmentSelected: (segmentId: number) => void,
  popup: SegmentTarget | null,
) {
  const [hover, setHover] = useState<Hover | null>(null)
  const hoverEnded = () => setHover(null)
  const rowHovered = (row: string, pointerType: string) => {
    if (hovers(pointerType)) {
      setHover({ row })
    }
  }
  const targetSelected = (item: SegmentTarget) => {
    if (selection !== null) {
      const listed = listedTarget(item, selection.selected.id, spotOf)
      segmentSelected(listed.segment.id)
    }
  }
  const targetHovered = ({ segment, target }: SegmentTarget) => {
    setHover({ segmentId: segment.id, target })
    targetSelected({ segment, target })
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
      targetSelected,
      targetHovered,
      hoverEnded,
    }
  }

  const { segments, selected, unitSystem } = selection
  const rowHover = hover && 'row' in hover ? hover.row : null
  const hoveredTarget =
    hover && 'row' in hover ? null : foundTarget(hover, segments)
  const target = popup ?? hoveredTarget
  const mapHoveredRow =
    target && targetRow(listedTarget(target, selected.id, spotOf), unitSystem)
  const highlightedRow = mapHoveredRow ?? rowHover

  return {
    rowFocus: { highlightedRow, mapHoveredRow, rowHovered, hoverEnded },
    highlights: drawnHighlights(selected, highlightedRow, unitSystem, spotOf),
    tooltip:
      hoveredTarget === null || popup !== null
        ? undefined
        : targetText(hoveredTarget, unitSystem, spotOf),
    targetSelected,
    targetHovered,
    hoverEnded,
  }
}
