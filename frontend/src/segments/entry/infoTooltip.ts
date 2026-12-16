import { useState } from 'react'
import type { MouseEvent } from 'react'

// Whether an info icon's text shows in its tooltip. Pointing at the icon shows it while the pointer is there. A click
// or tap shows it at once and keeps it until a click or tap elsewhere, or another on the icon. The click goes no
// further, so it doesn't switch the list to edit mode.
export function useInfoTooltip() {
  const [pointedAt, setPointedAt] = useState(false)
  const [pinned, setPinned] = useState(false)

  return {
    open: pointedAt || pinned,
    // Only a pinned tooltip listens for clicks elsewhere.
    pinned,
    pointerEntered: () => setPointedAt(true),
    pointerLeft: () => setPointedAt(false),
    clicked: (event: MouseEvent) => {
      event.stopPropagation()
      // A tap also counts as pointing, and the pointer stays there until the next tap elsewhere, so closing by a
      // second tap clears both.
      setPinned(!pinned)
      setPointedAt(false)
    },
    clickedElsewhere: () => {
      setPinned(false)
      setPointedAt(false)
    },
  }
}
