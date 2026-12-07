import { describe, expect, it } from 'vitest'
import { stationKeyAction } from './readingKeys'

describe('stationKeyAction', () => {
  it.each([
    [true, 'KeyI', 'insert'],
    [true, 'KeyR', 'remove'],
    [true, 'KeyN', null],
    [false, 'KeyI', null],
    [false, 'KeyR', null],
  ] as const)('reads Alt %j with %s as %j', (altKey, code, action) => {
    expect(stationKeyAction({ altKey, code })).toBe(action)
  })
})
