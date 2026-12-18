import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import type { PlacingButton } from '../map/unsurveyedLinePlacing'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'

// An open empty space menu: the pointer's place on the page, where it is anchored, and the segment map's button that
// places an unsurveyed line, whose rule the menu's item is enabled by and whose press it makes.
export type EmptySpaceMenuContents = { at: Point; placing: PlacingButton }

// The menu map mode opens on a click or tap on the segment map's empty space. emptyClicked opens it where the pointer
// was, with the segment map's placing button. placingChosen presses that button, which starts placing an unsurveyed
// line as the button itself does, and closes the menu. closed closes it with no change. The menu is map mode's, so any
// change of mode closes it (see useModeChange).
export function useEmptySpaceMenu(mode: EntryMode) {
  const [menu, setMenu] = useState<EmptySpaceMenuContents | null>(null)
  useModeChange(mode, () => setMenu(null))

  return {
    menu,
    emptyClicked: (at: Point, placing: PlacingButton) =>
      setMenu({ at, placing }),
    placingChosen: () => {
      if (menu?.placing.enabled) {
        menu.placing.press()
      }
      setMenu(null)
    },
    closed: () => setMenu(null),
  }
}

export type EmptySpaceMenuState = ReturnType<typeof useEmptySpaceMenu>
