import { describe, expect, it } from 'vitest'
import { clickEdits } from './denseClick'

describe('clickEdits', () => {
  it.each([
    ['switches when there is no selection', null, true],
    [
      'switches when the selection selects nothing',
      { isCollapsed: true },
      true,
    ],
    [
      "doesn't switch when the click ends a selection of text",
      { isCollapsed: false },
      false,
    ],
  ])('%s', (_, selection, expected) => {
    expect(clickEdits(selection)).toBe(expected)
  })
})
