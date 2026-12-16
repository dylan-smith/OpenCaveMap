import { useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { isMenuKey } from './readingKeys'

// Whether a row's menu is open, kept in the row so that opening it renders that row alone. The ellipsis button opens
// it, and so does Alt+M in one of the row's readings (see isMenuKey), which anchors it to the button too. The menu
// focuses its first item, and on closing gives focus back to what had it when it opened: the reading Alt+M was
// pressed in, or the button that was clicked.
export function useRowMenu() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const menu = {
    anchor,
    openFromButton: (event: MouseEvent<HTMLElement>) =>
      setAnchor(event.currentTarget),
    openOnMenuKey: (event: KeyboardEvent) => {
      if (isMenuKey(event)) {
        event.preventDefault()
        setAnchor(buttonRef.current)
      }
    },
    close: () => setAnchor(null),
    // Closes the menu, and gives focus back, before the item's action, so focus is where the action finds it. A
    // dialog the action opens then goes back there when it closes, and a field the action moves to keeps focus.
    // Without flushSync, the closing menu gives focus back after a confirmation dialog has put it on Cancel, and takes
    // it from Cancel to the reading.
    choose: (action: () => void) => {
      flushSync(() => setAnchor(null))
      action()
    },
  }
  // The button's ref is kept apart from the menu's state, which is read while rendering, where a ref may not be.
  return { buttonRef, menu }
}

export type RowMenuState = ReturnType<typeof useRowMenu>['menu']
