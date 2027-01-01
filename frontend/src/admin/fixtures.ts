import { screen, within } from '@testing-library/react'
import { jsonResponse, mockFetch } from '../test/mockFetch'
import type { AdminData, AdminTotals, AdminUser } from './api'

const noTotals: AdminTotals = {
  users: 0,
  usersJoinedLast7Days: 0,
  usersJoinedLast30Days: 0,
  usersActiveLast7Days: 0,
  usersActiveLast30Days: 0,
  projects: 0,
  segments: 0,
  projectsAddedLast30Days: 0,
  segmentsAddedLast30Days: 0,
}

// A user with only what the test is about filled in.
export function adminUser(user: Partial<AdminUser> = {}): AdminUser {
  return {
    name: 'Ann',
    email: null,
    joinedAt: '2026-12-01T12:00:00+00:00',
    lastActiveAt: null,
    activeDaysLast7Days: 0,
    activeDaysLast30Days: 0,
    activeDaysTotal: 0,
    projects: 0,
    segments: 0,
    importedSegments: 0,
    typedSegments: 0,
    stations: 0,
    connections: 0,
    lineMarkers: 0,
    unsurveyedLines: 0,
    unitSystems: [],
    hasSampleProject: true,
    ...user,
  }
}

export function adminData({
  totals,
  users = [],
}: {
  totals?: Partial<AdminTotals>
  users?: AdminUser[]
}): AdminData {
  return { totals: { ...noTotals, ...totals }, users }
}

// The signed-in user is an admin, and the Admin page's data is this.
export function mockAdminPage(data: AdminData) {
  mockFetch(
    async (url) => jsonResponse(url.endsWith('/api/admin') ? data : []),
    { isAdmin: true },
  )
}

// What the table's rows show in a column, top to bottom.
export function shownInColumn(label: string) {
  const [header, ...rows] = within(screen.getByRole('table')).getAllByRole(
    'row',
  )
  const index = within(header)
    .getAllByRole('columnheader')
    .findIndex((cell) => cell.textContent === label)
  return rows.map((row) => within(row).getAllByRole('cell')[index].textContent)
}
