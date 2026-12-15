import { describe, expect, it } from 'vitest'
import { shotLine } from './shotLine'

describe('shotLine', () => {
  it.each([
    ['a permanent shot', 'permanent', false, 2, 'solid', 'divider'],
    ['a jump shot', 'jump', false, 2, 'dashed', 'divider'],
    [
      'a permanent shot to review',
      'permanent',
      true,
      4,
      'solid',
      'warning.main',
    ],
    ['a jump shot to review', 'jump', true, 4, 'dashed', 'warning.main'],
  ] as const)(
    'draws %s with a %ipx %s line',
    (_, type, review, width, style, color) => {
      expect(shotLine({ type, review })).toEqual({ width, style, color })
    },
  )
})
