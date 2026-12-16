import { describe, expect, it } from 'vitest'
import { shotTypeToggle } from './shotTypeToggle'

describe('shotTypeToggle', () => {
  it.each([
    ['permanent', 'Mark as jump shot', 'jump'],
    ['jump', 'Mark as permanent shot', 'permanent'],
  ] as const)('offers a %s shot "%s", which sets %s', (from, text, type) => {
    expect(shotTypeToggle(from)).toEqual({ text, type })
  })
})
