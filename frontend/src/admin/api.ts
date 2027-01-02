import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import type { UnitSystem } from '../projects/api'
import { unableToLoad } from './loadError'

// The last 7 days are today and the six UTC days before it, and the last 30 are today and the 29 before it.
// Sample projects, and everything under them, are left out of the projects and segments. Those added before the app
// recorded when are in projects and segments only.
export type AdminTotals = {
  users: number
  usersJoinedLast7Days: number
  usersJoinedLast30Days: number
  usersActiveLast7Days: number
  usersActiveLast30Days: number
  projects: number
  segments: number
  projectsAddedLast30Days: number
  segmentsAddedLast30Days: number
}

// Times are ISO 8601 with an offset. A test user has no email. The last active time is kept to about the hour, and is
// null when no activity is recorded. Their sample project, and everything under it, is in none of the counts nor in the
// unit systems, which are in no particular order.
export type AdminUser = {
  name: string | null
  email: string | null
  joinedAt: string
  lastActiveAt: string | null
  activeDaysLast7Days: number
  activeDaysLast30Days: number
  activeDaysTotal: number
  projects: number
  segments: number
  importedSegments: number
  typedSegments: number
  stations: number
  connections: number
  lineMarkers: number
  unsurveyedLines: number
  unitSystems: UnitSystem[]
  hasSampleProject: boolean
}

// The users are in no particular order.
export type AdminData = {
  totals: AdminTotals
  users: AdminUser[]
}

export async function getAdminData(): Promise<AdminData> {
  const response = await apiFetch(`${apiBaseUrl}/api/admin`)
  if (!response.ok) {
    throw new Error(unableToLoad)
  }
  return (await response.json()) as AdminData
}
