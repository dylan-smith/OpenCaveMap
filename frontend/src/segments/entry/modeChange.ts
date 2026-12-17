import { useState } from 'react'
import type { EntryMode } from './entryMode'

// Calls changed when the entry screen's mode changes, by any route: a click, a key, Escape or a narrowed screen. For
// what one mode shows and the other takes away, such as a popup or a hover: the switch removes what would have reported
// its own end, so the caller clears it here. The change is caught as the new mode renders, so no render shows the old
// mode's state in the new one.
export function useModeChange(mode: EntryMode, changed: () => void) {
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    changed()
  }
}
