import { useState } from 'react'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'

// Where a popup map mode opens over the segment map was opened, such as the item it is about and the place on the page
// it is anchored at, or null while it is closed: open opens it there, and close closes it. The popup is map mode's, so
// any change of mode closes it (see useModeChange).
export function usePopupPlace<Place>(mode: EntryMode) {
  const [place, setPlace] = useState<Place | null>(null)
  useModeChange(mode, () => setPlace(null))
  return {
    place,
    open: (opened: Place) => setPlace(opened),
    close: () => setPlace(null),
  }
}
