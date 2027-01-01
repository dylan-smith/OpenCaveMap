import { useMatches } from 'react-router'

// What a route can say about its page in its handle. A wide page gets a wider column, for a screen with something
// beside its form, as the segment entry screen has its segment map, or a wide table. 'forAdmins' is wide for an admin
// and not for anyone else, who gets the not-found page at that address, which should look as it does elsewhere.
export type PageHandle = { wide?: boolean | 'forAdmins' }

export type PageWidth = 'md' | 'lg'

export function isWide(handle: PageHandle | undefined, isAdmin: boolean) {
  return handle?.wide === 'forAdmins' ? isAdmin : handle?.wide === true
}

// The widest the page's column is, as a Material UI breakpoint.
export function usePageWidth(isAdmin: boolean): PageWidth {
  const wide = useMatches().some((match) =>
    isWide(match.handle as PageHandle | undefined, isAdmin),
  )
  return wide ? 'lg' : 'md'
}
