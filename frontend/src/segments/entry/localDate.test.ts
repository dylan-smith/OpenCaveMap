import { afterEach, describe, expect, it, vi } from 'vitest'
import { localDate } from './localDate'

describe('localDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // The device's time zone is the TZ the test runs in.
  it.each([
    ['UTC', '2026-12-10T05:30:00Z', '2026-12-10'],
    // Late in the evening west of UTC, it's already tomorrow in UTC.
    ['America/Vancouver', '2026-12-10T05:30:00Z', '2026-12-09'],
    // Early in the morning east of UTC, it's still yesterday in UTC.
    ['Pacific/Auckland', '2026-12-09T13:30:00Z', '2026-12-10'],
    ['UTC', '2026-03-04T12:00:00Z', '2026-03-04'],
  ])('in %s at %s is %s', (timeZone, instant, expected) => {
    vi.stubEnv('TZ', timeZone)

    expect(localDate(new Date(instant))).toBe(expected)
  })
})
