import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import { unableToLoad } from './loadError'

// The last 7 days are today and the six UTC days before it, and the last 30 are today and the 29 before it.
export type AdminTotals = {
  users: number
  usersJoinedLast7Days: number
  usersJoinedLast30Days: number
  usersActiveLast7Days: number
  usersActiveLast30Days: number
}

// Times are ISO 8601 with an offset. A test user has no email. The last active time is kept to about the hour, and is
// null when no activity is recorded.
export type AdminUser = {
  name: string | null
  email: string | null
  joinedAt: string
  lastActiveAt: string | null
  activeDaysLast7Days: number
  activeDaysLast30Days: number
  activeDaysTotal: number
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
