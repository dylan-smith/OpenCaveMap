import { useMatches } from 'react-router'

// What a route can say about its page in its handle. A wide page gets a wider column, for a screen with something
// beside its form, as the segment entry screen has its segment map, or a wide table. A page for admins only is wide
// for an admin only, since anyone else gets the not-found page at its address, which should look as it does elsewhere.
export type PageHandle = { wide?: boolean; adminOnly?: boolean }

export type PageWidth = 'md' | 'lg'

// The widest the page's column is, as a Material UI breakpoint.
export function usePageWidth(isAdmin: boolean): PageWidth {
  const wide = useMatches().some((match) => {
    const handle = match.handle as PageHandle | undefined
    return handle?.wide === true && (isAdmin || !handle.adminOnly)
  })
  return wide ? 'lg' : 'md'
}
