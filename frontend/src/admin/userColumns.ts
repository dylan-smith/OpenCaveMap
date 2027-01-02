import type { UnitSystem } from '../projects/api'
import type { AdminUser } from './api'

export type SortDirection = 'asc' | 'desc'

// One line of a cell or header. A list is shown side by side, each value under its label in the header.
export type Line = string | readonly string[]

// A column of the users table: a main value, and for most a secondary one beneath it, which the header names in the
// same way. sortValue is the main value as it sorts, null where the user has none. firstDirection is the order its
// first click gives.
export type UserColumn = {
  id: string
  label: string
  secondaryLabel?: Line
  numeric: boolean
  firstDirection: SortDirection
  sortValue: (user: AdminUser) => string | number | null
  text: (user: AdminUser) => Line
  secondaryText?: (user: AdminUser) => string | null
}

// In the browser's language and time zone, as the time beneath it is.
export function formatDate(time: string) {
  return new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

export function formatTimeOfDay(time: string) {
  return new Date(time).toLocaleTimeString(undefined, { timeStyle: 'short' })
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
  return hasSampleProject ? 'Sample kept' : 'Sample deleted'
}

export function connectionsLabel(connections: number) {
  return `${connections.toLocaleString()} ${connections === 1 ? 'connection' : 'connections'}`
}

// A column of counts, its first click putting the largest at the top.
function countColumn<Id extends string>(
  id: Id,
  label: string,
  count: (user: AdminUser) => number,
  secondaryLabel: string,
  secondaryText: (user: AdminUser) => string,
) {
  return {
    id,
    label,
    secondaryLabel,
    numeric: true,
    firstDirection: 'desc',
    sortValue: count,
    text: (user: AdminUser) => count(user).toLocaleString(),
    secondaryText,
  } as const
}

// Left to right.
export const userColumns = [
  {
    id: 'user',
    label: 'User',
    secondaryLabel: 'Email',
    numeric: false,
    firstDirection: 'asc',
    sortValue: (user) => user.name,
    text: (user) => user.name ?? '',
    secondaryText: (user) => user.email,
  },
  {
    id: 'joined',
    label: 'Joined',
    numeric: false,
    firstDirection: 'desc',
    sortValue: (user) => Date.parse(user.joinedAt),
    text: (user) => formatDate(user.joinedAt),
  },
  {
    id: 'lastActive',
    label: 'Last active',
    numeric: false,
    firstDirection: 'desc',
    sortValue: (user) =>
      user.lastActiveAt === null ? null : Date.parse(user.lastActiveAt),
    text: (user) =>
      user.lastActiveAt === null
        ? 'Not recorded'
        : formatDate(user.lastActiveAt),
    secondaryText: (user) =>
      user.lastActiveAt === null ? null : formatTimeOfDay(user.lastActiveAt),
  },
  {
    id: 'activeDays',
    label: 'Active days',
    secondaryLabel: ['7d', '30d', 'All'],
    numeric: true,
    firstDirection: 'desc',
    sortValue: (user) => user.activeDaysLast30Days,
    text: (user) =>
      [
        user.activeDaysLast7Days,
        user.activeDaysLast30Days,
        user.activeDaysTotal,
      ].map((days) => days.toLocaleString()),
  },
  countColumn(
    'projects',
    'Projects',
    (user) => user.projects,
    'Sample project',
    (user) => sampleProjectLabel(user.hasSampleProject),
  ),
  countColumn(
    'segments',
    'Segments',
    (user) => user.segments,
    'Imported · Typed',
    (user) =>
      `${user.importedSegments.toLocaleString()} imported · ${user.typedSegments.toLocaleString()} typed`,
  ),
  countColumn(
    'stations',
    'Stations',
    (user) => user.stations,
    'Connections',
    (user) => connectionsLabel(user.connections),
  ),
  countColumn(
    'lineMarkers',
    'Line markers',
    (user) => user.lineMarkers,
    'Unsurveyed lines',
    (user) => `${user.unsurveyedLines.toLocaleString()} unsurveyed`,
  ),
  {
    id: 'units',
    label: 'Units',
    numeric: false,
    firstDirection: 'asc',
    sortValue: (user) => unitSystemsLabel(user.unitSystems) || null,
    text: (user) => unitSystemsLabel(user.unitSystems) || 'None',
  },
] as const satisfies UserColumn[]

export type UserColumnId = (typeof userColumns)[number]['id']
