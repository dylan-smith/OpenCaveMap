import { describe, expect, it } from 'vitest'
import { scrollToShow } from './denseScroll'

// The list shows 100px of its content from scrollTop 200, so from 200 to 300.
const view = { scrollTop: 200, height: 100 }

describe('scrollToShow', () => {
  it.each([
    ['in view', { top: 220, bottom: 240 }, null],
    ['filling the view exactly', { top: 200, bottom: 300 }, null],
    ['above the view', { top: 120, bottom: 140 }, 120],
    ['cut off at the top', { top: 190, bottom: 210 }, 190],
    ['below the view', { top: 400, bottom: 420 }, 320],
    ['cut off at the bottom', { top: 290, bottom: 310 }, 210],
    ['taller than the view', { top: 400, bottom: 550 }, 400],
    // A scroll is in whole pixels, so one to a row at a part of a pixel goes past it rather than short of it.
    [
      'above the view, at a part of a pixel',
      { top: 120.6, bottom: 145.6 },
      120,
    ],
    [
      'below the view, at a part of a pixel',
      { top: 400.4, bottom: 425.4 },
      326,
    ],
  ])('scrolls a row %s, %o, to %s', (_, row, expected) => {
    expect(scrollToShow(row, view)).toBe(expected)
  })
})
