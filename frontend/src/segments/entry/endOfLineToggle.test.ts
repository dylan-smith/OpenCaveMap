import { describe, expect, it } from 'vitest'
import { endOfLineToggle } from './endOfLineToggle'

describe('endOfLineToggle', () => {
  it.each([
    ['not an end of line', false, 'Mark as end of line', true],
    ['an end of line', true, 'Unmark as end of line', false],
  ])('offers a station %s "%s", which sets %s', (_, from, text, endOfLine) => {
    expect(endOfLineToggle(from)).toEqual({ text, endOfLine })
  })
})
