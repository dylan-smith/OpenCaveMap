import { useMatches } from 'react-router'

// What a route can say about its page in its handle. A wide page gets a wider column, for a screen with something
// beside its form, as the segment entry screen has its segment map.
export type PageHandle = { wide?: boolean }

export type PageWidth = 'md' | 'lg'

// The widest the page's column is, as a Material UI breakpoint.
export function usePageWidth(): PageWidth {
  const wide = useMatches().some(
    (match) => (match.handle as PageHandle | undefined)?.wide === true,
  )
  return wide ? 'lg' : 'md'
}
