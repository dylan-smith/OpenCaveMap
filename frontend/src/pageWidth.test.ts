import { describe, expect, it } from 'vitest'
import { isWide } from './pageWidth'
import type { PageHandle } from './pageWidth'

describe('isWide', () => {
  it.each<[string, PageHandle | undefined, boolean, boolean]>([
    ['the Admin page for an admin', { wide: 'forAdmins' }, true, true],
    ['the Admin page for anyone else', { wide: 'forAdmins' }, false, false],
    ['a wide page for an admin', { wide: true }, true, true],
    ['a wide page for anyone else', { wide: true }, false, true],
    ['a page that says nothing, for an admin', undefined, true, false],
  ])('%s', (_, handle, isAdmin, expected) => {
    expect(isWide(handle, isAdmin)).toBe(expected)
  })
})
