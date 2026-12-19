import { createContext, useContext, useLayoutEffect } from 'react'
import { useMatches } from 'react-router'

// What a route can say about its page in its handle. A wide page gets a wider column, for a screen with something
// beside its form, as the segment entry screen has its segment map.
export type PageHandle = { wide?: boolean }

// The widest the page's column is, as a Material UI breakpoint.
export function usePageWidth() {
  const wide = useMatches().some(
    (match) => (match.handle as PageHandle | undefined)?.wide === true,
  )
  return wide ? 'lg' : 'md'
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
