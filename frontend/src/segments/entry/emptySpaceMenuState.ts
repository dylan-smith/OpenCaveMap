import { stationPositions } from '../map/stationPositions'
import type { Point } from '../map/stationPositions'
import { placingButton, usePlacingState } from '../map/unsurveyedLinePlacing'
import type { PlacingButton, PlacingState } from '../map/unsurveyedLinePlacing'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'
import { usePopupPlace } from './popupPlace'
import { draftReadings } from './segmentDraft'
import type { Draft } from './segmentDraft'

// What an open empty space menu shows: where it is anchored, the pointer's place on the page, and the segment map's
// button that places an unsurveyed line (see placingButton), whose rule enables the menu's item and whose press it
// makes.
export type EmptySpaceMenuContents = { at: Point; placing: PlacingButton }

// Null when no menu is open.
function emptySpaceMenu(
  draft: Draft | null,
  at: Point | null,
  placing: PlacingState,
): EmptySpaceMenuContents | null {
  return draft === null || at === null
    ? null
    : {
        at,
        placing: placingButton(placing, stationPositions(draftReadings(draft))),
      }
}

// The menu map mode opens on a click or tap on the segment map's empty space, and the placing of an unsurveyed line it
// starts, which the segment map's own button shares (see usePlacingState). emptyClicked opens the menu where the
// pointer was. placingChosen presses the segment map's button, starting placing as the button does, and closes the
// menu. closed closes it with no change. Both are map mode's, so any change of mode closes the menu and ends placing.
export function useEmptySpaceMenu(draft: Draft | null, mode: EntryMode) {
  const placing = usePlacingState()
  const [, setPlacing] = placing
  useModeChange(mode, () => setPlacing(null))
  const { place, open, close } = usePopupPlace<Point>(mode)
  const menu = emptySpaceMenu(draft, place, placing)

  return {
    menu,
    placing,
    emptyClicked: open,
    placingChosen: () => {
      menu?.placing.press()
      close()
    },
    closed: close,
  }
}

export type EmptySpaceMenuState = ReturnType<typeof useEmptySpaceMenu>
