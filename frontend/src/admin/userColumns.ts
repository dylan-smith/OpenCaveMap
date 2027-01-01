import type { UnitSystem } from '../projects/api'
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

// Metric first, whichever order they come in.
export function unitSystemsLabel(unitSystems: UnitSystem[]) {
  return [
    unitSystems.includes('metric') && 'Metric',
    unitSystems.includes('imperial') && 'Imperial',
  ]
    .filter(Boolean)
    .join(', ')
}

export function sampleProjectLabel(hasSampleProject: boolean) {
  return hasSampleProject ? 'Kept' : 'Deleted'
}

// A column of numbers, its first click putting the largest at the top.
function countColumn<Id extends string>(
  id: Id,
  label: string,
  count: (user: AdminUser) => number,
) {
  return {
    id,
    label,
    firstDirection: 'desc',
    sortValue: count,
    text: (user: AdminUser) => count(user).toLocaleString(),
  } as const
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
  {
    id: 'lastActive',
    label: 'Last active',
    firstDirection: 'desc',
    sortValue: (user) =>
      user.lastActiveAt === null ? null : Date.parse(user.lastActiveAt),
    text: (user) =>
      user.lastActiveAt === null
        ? 'Not recorded'
        : formatTime(user.lastActiveAt),
  },
  countColumn(
    'activeDaysLast7',
    'Active days (last 7)',
    (user) => user.activeDaysLast7Days,
  ),
  countColumn(
    'activeDaysLast30',
    'Active days (last 30)',
    (user) => user.activeDaysLast30Days,
  ),
  countColumn(
    'activeDaysTotal',
    'Active days (total)',
    (user) => user.activeDaysTotal,
  ),
  countColumn('projects', 'Projects', (user) => user.projects),
  countColumn('segments', 'Segments (total)', (user) => user.segments),
  countColumn(
    'importedSegments',
    'Segments (imported)',
    (user) => user.importedSegments,
  ),
  countColumn(
    'typedSegments',
    'Segments (typed)',
    (user) => user.typedSegments,
  ),
  countColumn('stations', 'Stations', (user) => user.stations),
  countColumn('connections', 'Connections', (user) => user.connections),
  countColumn('lineMarkers', 'Line markers', (user) => user.lineMarkers),
  countColumn(
    'unsurveyedLines',
    'Unsurveyed lines',
    (user) => user.unsurveyedLines,
  ),
  {
    id: 'unitSystems',
    label: 'Unit systems',
    firstDirection: 'asc',
    sortValue: (user) => unitSystemsLabel(user.unitSystems) || null,
    text: (user) => unitSystemsLabel(user.unitSystems),
  },
  {
    id: 'sampleProject',
    label: 'Sample project',
    firstDirection: 'asc',
    sortValue: (user) => sampleProjectLabel(user.hasSampleProject),
    text: (user) => sampleProjectLabel(user.hasSampleProject),
  },
] as const satisfies UserColumn[]

export type UserColumnId = (typeof userColumns)[number]['id']
