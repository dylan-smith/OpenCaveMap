import type { AdminUser } from './api'

export type SortDirection = 'asc' | 'desc'

// A column of the users table. sortValue is what it sorts by, null where the user has nothing in it, and text is what
// its cell shows. firstDirection is the order its first click gives.
export type UserColumn = {
  id: string
  label: string
  firstDirection: SortDirection
  sortValue: (user: AdminUser) => string | number | null
  text: (user: AdminUser) => string
}

// In the browser's language and time zone.
export function formatTime(time: string) {
  return new Date(time).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

// Left to right.
export const userColumns = [
  {
    id: 'name',
    label: 'Name',
    firstDirection: 'asc',
    sortValue: (user) => user.name,
    text: (user) => user.name ?? '',
  },
  {
    id: 'email',
    label: 'Email',
    firstDirection: 'asc',
    sortValue: (user) => user.email,
    text: (user) => user.email ?? '',
  },
  {
    id: 'joined',
    label: 'Joined',
    firstDirection: 'desc',
    sortValue: (user) => Date.parse(user.joinedAt),
    text: (user) => formatTime(user.joinedAt),
  },
] as const satisfies UserColumn[]

export type UserColumnId = (typeof userColumns)[number]['id']
