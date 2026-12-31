import type { LineMarkerType, ShotType } from '../api'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { lineMarkerAdditions } from './lineMarkerWording'
import { usePopupPlace } from './popupPlace'
import { mapTargetRow } from './rowFocus'
import { shotLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'
import type { ListedSegment } from './denseRows'
import { shotTypeToggle } from './shotTypeToggle'

// Where a shot's menu was opened: the row of the shot clicked on the segment map, the pointer's place on the page, and
// the fraction along the shot nearest it, where a line marker added from the menu goes.
export type MenuPlace = { row: string; at: Point; fraction: number }

// What an open shot's menu shows: the shot's label, its item for the shot's type (see shotTypeToggle), its items that
// add each type of line marker (see lineMarkerAdditions), and where it is anchored. Null when no menu is open, or its
// shot has gone from the segment.
export function shotMenu(
  segment: ListedSegment | null,
  place: MenuPlace | null,
) {
  if (segment === null || place === null) {
    return null
  }
  const index = segment.shots.findIndex((shot) => shot.key === place.row)
  return index < 0
    ? null
    : {
        row: place.row,
        label: shotLabel(segment, index),
        item: shotTypeToggle(segment.shots[index].type),
        additions: lineMarkerAdditions,
        at: place.at,
        fraction: place.fraction,
      }
}

export type MenuContents = NonNullable<ReturnType<typeof shotMenu>>

// The menu map mode opens on a shot clicked or tapped on the segment map. shotClicked opens it on the shot, by its
// position along the segment, where the pointer was, with the fraction along the shot nearest it. chosen sets the
// menu's shot to the type its item sets, through changeType (see updateShotType), and closes the menu.
// lineMarkerChosen adds a line marker of the type chosen to the menu's shot at that fraction, through addLineMarker,
// with where the menu was opened, where the line marker's panel opens, and closes the menu. closed closes it with no
// change. The menu is map mode's, so any change of mode closes it (see useModeChange).
export function useShotMenu(
  draft: Draft | null,
  mode: EntryMode,
  changeType: (row: string, type: ShotType) => void,
  addLineMarker: (
    row: string,
    type: LineMarkerType,
    position: number,
    at: Point,
  ) => void,
) {
  const { place, open, close } = usePopupPlace<MenuPlace>(mode)
  const menu = shotMenu(draft, place)

  return {
    menu,
    shotClicked: (shot: number, at: Point, fraction: number) => {
      const row = draft === null ? null : mapTargetRow(draft, { shot })
      if (row !== null) {
        open({ row, at, fraction })
      }
    },
    chosen: () => {
      if (menu !== null) {
        changeType(menu.row, menu.item.type)
      }
      close()
    },
    lineMarkerChosen: (type: LineMarkerType) => {
      if (menu !== null) {
        addLineMarker(menu.row, type, menu.fraction, menu.at)
      }
      close()
    },
    closed: close,
  }
}

export type ShotMenuState = ReturnType<typeof useShotMenu>
