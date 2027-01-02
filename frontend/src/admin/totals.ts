import type { AdminTotals } from './api'

// The Admin page's totals, in the order they are shown.
export function totalsShown(totals: AdminTotals) {
  return [
    { label: 'Users', value: totals.users },
    { label: 'Joined in the last 7 days', value: totals.usersJoinedLast7Days },
    {
      label: 'Joined in the last 30 days',
      value: totals.usersJoinedLast30Days,
    },
    { label: 'Active in the last 7 days', value: totals.usersActiveLast7Days },
    {
      label: 'Active in the last 30 days',
      value: totals.usersActiveLast30Days,
    },
    { label: 'Projects', value: totals.projects },
    { label: 'Segments', value: totals.segments },
    {
      label: 'Projects added in the last 30 days',
      value: totals.projectsAddedLast30Days,
    },
    {
      label: 'Segments added in the last 30 days',
      value: totals.segmentsAddedLast30Days,
    },
  ]
}
