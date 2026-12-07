import { describe, expect, it } from 'vitest'
import { userOf } from './appSession'
import type { Session } from './auth/session'

describe('userOf', () => {
  it.each<[string, Session, string]>([
    [
      'the email when there is one',
      { token: 't', name: 'Ann', email: 'ann@example.com', provider: 'google' },
      'google:ann@example.com',
    ],
    [
      'the name when there is no email',
      { token: 't', name: 'Ann', provider: 'test' },
      'test:Ann',
    ],
    [
      'the provider, so the same name elsewhere is someone else',
      { token: 't', name: 'Ann', provider: 'service' },
      'service:Ann',
    ],
  ])('names the user by %s', (_, session, expected) => {
    expect(userOf(session)).toBe(expected)
  })
})
