import { describe, expect, it } from 'vitest'
import { adminUser } from './fixtures'
import { sortAfterClick, sortUsers } from './userSort'
import type { UserSort } from './userSort'

describe('sortUsers', () => {
  const users = [
    adminUser({
      name: 'bea',
      email: 'z@example.com',
      joinedAt: '2026-12-02T01:00:00+00:00',
      lastActiveAt: '2026-12-30T01:00:00+00:00',
    }),
    adminUser({
      name: null,
      email: null,
      joinedAt: '2026-12-03T00:00:00+00:00',
    }),
    adminUser({
      name: 'Cal',
      email: null,
      // Earlier than bea's, though its text sorts after hers.
      joinedAt: '2026-12-02T02:00:00+05:00',
    }),
    adminUser({
      name: 'Ann',
      email: 'a@example.com',
      joinedAt: '2026-12-01T00:00:00+00:00',
      lastActiveAt: '2026-12-31T01:00:00+00:00',
    }),
  ]

  it.each<[UserSort, (string | null)[]]>([
    [{ column: 'name', direction: 'asc' }, ['Ann', 'bea', 'Cal', null]],
    [{ column: 'name', direction: 'desc' }, ['Cal', 'bea', 'Ann', null]],
    [{ column: 'email', direction: 'asc' }, ['Ann', 'bea', null, 'Cal']],
    [{ column: 'email', direction: 'desc' }, ['bea', 'Ann', null, 'Cal']],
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
      { column: 'name', direction: 'asc' },
    ],
    [
      'reverses the column it is on',
      { column: 'name', direction: 'asc' },
      { column: 'name', direction: 'desc' },
    ],
    [
      'reverses it back',
      { column: 'name', direction: 'desc' },
      { column: 'name', direction: 'asc' },
    ],
    [
      'starts times from the newest',
      { column: 'name', direction: 'asc' },
      { column: 'joined', direction: 'desc' },
    ],
  ])('%s', (_, sort, expected) => {
    expect(sortAfterClick(sort, expected.column)).toEqual(expected)
  })
})
