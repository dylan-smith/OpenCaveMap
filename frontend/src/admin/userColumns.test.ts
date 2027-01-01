import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatTime } from './userColumns'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('formatTime', () => {
  it.each([
    ['America/Phoenix', /\b31\b.*\b7:30/],
    ['Asia/Tokyo', /\b1\b.*\b11:30/],
  ])('shows a time as it is in %s', (timeZone, expected) => {
    vi.stubEnv('TZ', timeZone)

    expect(formatTime('2027-01-01T02:30:00+00:00')).toMatch(expected)
  })
})
