import { useState } from 'react'
import type { ShotType } from '../api'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { mapTargetRow } from './rowFocus'
import { shotLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'
import { shotTypeToggle } from './shotTypeToggle'

// Where a shot type menu was opened: the row of the shot clicked on the segment map, and the pointer's place on the
// page.
export type MenuPlace = { row: string; at: Point }

// What an open shot type menu shows: the shot's label, its one item for the shot's type (see shotTypeToggle), and where
// it is anchored. Null when no menu is open, or its shot has gone from the draft.
export function shotTypeMenu(draft: Draft | null, place: MenuPlace | null) {
  if (draft === null || place === null) {
    return null
  }
  const index = draft.shots.findIndex((shot) => shot.key === place.row)
  return index < 0
    ? null
    : {
        row: place.row,
        label: shotLabel(draft, index),
        item: shotTypeToggle(draft.shots[index].type),
        at: place.at,
      }
}

export type MenuContents = NonNullable<ReturnType<typeof shotTypeMenu>>

// The shot type menu map mode opens on a shot clicked or tapped on the segment map. shotClicked opens it on the shot,
// by its position along the segment, where the pointer was. chosen sets the menu's shot to the type its item sets,
// through changeType (see updateShotType), and closes the menu. closed closes it with no change. The menu is map
// mode's, so any change of mode closes it, by any route, as a narrowed screen does: the switch takes the menu away
// before it can report closing. As with the hover (see useHoverEndsWithMode), the change is caught as the new mode
// renders.
export function useShotTypeMenu(
  draft: Draft | null,
  mode: EntryMode,
  changeType: (row: string, type: ShotType) => void,
) {
  const [place, setPlace] = useState<MenuPlace | null>(null)
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setPlace(null)
  }
  const menu = shotTypeMenu(draft, place)

  return {
    menu,
    shotClicked: (shot: number, at: Point) => {
      const row = draft === null ? null : mapTargetRow(draft, { shot })
      if (row !== null) {
        setPlace({ row, at })
      }
    },
    chosen: () => {
      if (menu !== null) {
        changeType(menu.row, menu.item.type)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type ShotTypeMenuState = ReturnType<typeof useShotTypeMenu>
