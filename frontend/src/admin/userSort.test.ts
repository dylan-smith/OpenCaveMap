import { describe, expect, it } from 'vitest'
import type { AdminUser } from './api'
import { adminUser } from './fixtures'
import type { UserColumnId } from './userColumns'
import { sortAfterClick, sortUsers } from './userSort'
import type { UserSort } from './userSort'

describe('sortUsers', () => {
  const users = [
    adminUser({
      name: 'bea',
      joinedAt: '2026-12-02T01:00:00+00:00',
      lastActiveAt: '2026-12-30T01:00:00+00:00',
    }),
    adminUser({
      name: null,
      joinedAt: '2026-12-03T00:00:00+00:00',
    }),
    adminUser({
      name: 'Cal',
      // Earlier than bea's, though its text sorts after hers.
      joinedAt: '2026-12-02T02:00:00+05:00',
    }),
    adminUser({
      name: 'Ann',
      joinedAt: '2026-12-01T00:00:00+00:00',
      lastActiveAt: '2026-12-31T01:00:00+00:00',
    }),
  ]

  // Each has less of what is beside the value it sorts by, so a sort by that would put them the other way round.
  it.each<[UserColumnId, Partial<AdminUser>, Partial<AdminUser>]>([
    [
      'activeDays',
      { activeDaysLast7Days: 0, activeDaysLast30Days: 9, activeDaysTotal: 9 },
      { activeDaysLast7Days: 1, activeDaysLast30Days: 8, activeDaysTotal: 99 },
    ],
    [
      'segments',
      { segments: 10, importedSegments: 1, typedSegments: 9 },
      { segments: 9, importedSegments: 9, typedSegments: 0 },
    ],
    [
      'stations',
      { stations: 10, connections: 0 },
      { stations: 9, connections: 3 },
    ],
    [
      'lineMarkers',
      { lineMarkers: 10, unsurveyedLines: 0 },
      { lineMarkers: 9, unsurveyedLines: 3 },
    ],
  ])('sorts %s by its main value', (column, more, less) => {
    const sorted = sortUsers(
      [
        adminUser({ ...less, name: 'Less' }),
        adminUser({ ...more, name: 'More' }),
      ],
      { column, direction: 'desc' },
    )

    expect(sorted.map((user) => user.name)).toEqual(['More', 'Less'])
  })

  it.each<[UserSort, (string | null)[]]>([
    [{ column: 'user', direction: 'asc' }, ['Ann', 'bea', 'Cal', null]],
    [{ column: 'user', direction: 'desc' }, ['Cal', 'bea', 'Ann', null]],
    [{ column: 'joined', direction: 'asc' }, ['Ann', 'Cal', 'bea', null]],
    [{ column: 'joined', direction: 'desc' }, [null, 'bea', 'Cal', 'Ann']],
    [{ column: 'lastActive', direction: 'asc' }, ['bea', 'Ann', null, 'Cal']],
    [{ column: 'lastActive', direction: 'desc' }, ['Ann', 'bea', null, 'Cal']],
  ])('sorts by %o, with empty values last', (sort, expected) => {
    expect(sortUsers(users, sort).map((user) => user.name)).toEqual(expected)
  })
})

describe('sortAfterClick', () => {
  it.each<[string, UserSort, UserSort]>([
    [
      'starts text from A',
      { column: 'joined', direction: 'desc' },
      { column: 'user', direction: 'asc' },
    ],
    [
      'reverses the column it is on',
      { column: 'user', direction: 'asc' },
      { column: 'user', direction: 'desc' },
    ],
    [
      'reverses it back',
      { column: 'user', direction: 'desc' },
      { column: 'user', direction: 'asc' },
    ],
    [
      'starts times from the newest',
      { column: 'user', direction: 'asc' },
      { column: 'joined', direction: 'desc' },
    ],
  ])('%s', (_, sort, expected) => {
    expect(sortAfterClick(sort, expected.column)).toEqual(expected)
  })
})
