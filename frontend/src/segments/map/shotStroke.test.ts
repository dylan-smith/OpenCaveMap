import { describe, expect, it } from 'vitest'
import type { ShotType } from '../api'
import { shotDashes } from './shotStroke'

describe('shotDashes', () => {
  it.each<[ShotType, number, string | undefined]>([
    ['permanent', 2, undefined],
    ['permanent', 5, undefined],
    ['jump', 2, '6 10'],
    ['jump', 5, '15 25'],
  ])('draws a %s shot %d wide with dashes %s', (type, width, dashes) => {
    expect(shotDashes(type, width)).toBe(dashes)
  })
})
