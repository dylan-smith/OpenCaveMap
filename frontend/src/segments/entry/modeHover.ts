import { useState } from 'react'
import type { EntryMode } from './entryMode'

// Ends the hover (see useRowFocus) when the entry screen's mode changes, by any route: a click, a key, Escape or a
// narrowed screen. The switch takes away the segment map or the rows the pointer was over, before they can report it
// leaving, so the hover would otherwise outlive them, and win over the focused row in the other mode. The change is
// caught as the new mode renders, so no render shows the old hover in it.
export function useHoverEndsWithMode(mode: EntryMode, hoverEnded: () => void) {
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    hoverEnded()
  }
}
