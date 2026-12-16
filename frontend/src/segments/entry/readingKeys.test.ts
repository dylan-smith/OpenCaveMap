import { describe, expect, it } from 'vitest'
import { isMenuKey } from './readingKeys'

describe('isMenuKey', () => {
  it.each([
    [true, 'KeyM', true],
    [true, 'KeyN', false],
    [true, 'KeyI', false],
    [true, 'KeyR', false],
    [false, 'KeyM', false],
  ] as const)('reads Alt %j with %s as %j', (altKey, code, isMenu) => {
    expect(isMenuKey({ altKey, code })).toBe(isMenu)
  })
})
