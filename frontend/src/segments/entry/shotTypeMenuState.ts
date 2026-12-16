import { useState } from 'react'
import type { ShotType } from '../api'
import type { Point } from '../map/stationPositions'
import { mapTargetRow } from './rowFocus'
import { shotLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Where a shot type menu was opened: the row of the shot clicked on the segment map, and the pointer's place on the
// page.
export type OpenedMenu = { row: string; at: Point }

// What an open shot type menu shows: the shot's label, its current type, and where it is anchored. Null when no menu is
// open, or its shot has gone from the draft.
export function shotTypeMenu(draft: Draft | null, opened: OpenedMenu | null) {
  if (draft === null || opened === null) {
    return null
  }
  const index = draft.shots.findIndex((shot) => shot.key === opened.row)
  return index < 0
    ? null
    : {
        row: opened.row,
        label: shotLabel(draft, index),
        type: draft.shots[index].type,
        at: opened.at,
      }
}

export type OpenMenu = NonNullable<ReturnType<typeof shotTypeMenu>>

// The shot type menu map mode opens on a shot clicked or tapped on the segment map. opened takes the shot, by its
// position along the segment, and where the pointer was. chosen sets the menu's shot to a type, through
// changeType (see updateShotType), and closes the menu. closed closes it with no change.
export function useShotTypeMenu(
  draft: Draft | null,
  changeType: (row: string, type: ShotType) => void,
) {
  const [opened, setOpened] = useState<OpenedMenu | null>(null)
  const menu = shotTypeMenu(draft, opened)

  return {
    menu,
    opened: (shot: number, at: Point) => {
      const row = draft === null ? null : mapTargetRow(draft, { shot })
      if (row !== null) {
        setOpened({ row, at })
      }
    },
    chosen: (type: ShotType) => {
      if (menu !== null) {
        changeType(menu.row, type)
      }
      setOpened(null)
    },
    closed: () => setOpened(null),
  }
}

export type ShotTypeMenuState = ReturnType<typeof useShotTypeMenu>
