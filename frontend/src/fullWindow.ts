import { createContext, useContext, useLayoutEffect, useState } from 'react'
import { appHeaderHeight } from './appHeaderHeight'
import type { PageWidth } from './pageWidth'

// The height of the window below the app header, which a page laid out across the whole window has, on a phone-width
// screen (xs) and from sm up, where the header is taller.
export const fullWindowHeight = {
  xs: `calc(100vh - ${appHeaderHeight.xs}px)`,
  sm: `calc(100vh - ${appHeaderHeight.sm}px)`,
}

// How a page asks the shell to lay it out across the whole window below the app header, with no column and no padding,
// given by the shell (see useFullWindow).
export const FullWindowContext = createContext<(fullWindow: boolean) => void>(
  () => {},
)

// Lays the page out across the whole window below the app header while fullWindow is true, and in the page's column
// otherwise and once the page has gone. It is for a page that needs the room only part of the time, which its route
// can't say, as the segment entry screen does in map mode. The change is made before the browser paints, so the page
// is never drawn in the wrong layout, and inside the render a view transition captures.
export function useFullWindow(fullWindow: boolean) {
  const setFullWindow = useContext(FullWindowContext)
  useLayoutEffect(() => {
    setFullWindow(fullWindow)
    return () => setFullWindow(false)
  }, [setFullWindow, fullWindow])
}

// The shell's side: whether the page has asked for the whole window, and the function FullWindowContext gives pages to
// ask with.
export function useFullWindowRequest() {
  const [requested, setRequested] = useState(false)
  return { requested, setRequested }
}

// What the shell's main column gets. A page's request for the whole window counts only while its page is shown: a page
// kept hidden behind the sign-in page still holds its request, and the sign-in page has the column.
export function mainLayout(
  pageWidth: PageWidth,
  fullWindowRequested: boolean,
  pagesVisible: boolean,
) {
  return fullWindowRequested && pagesVisible
    ? { maxWidth: false as const, disableGutters: true, py: 0 }
    : { maxWidth: pageWidth, disableGutters: false, py: 4 }
}
