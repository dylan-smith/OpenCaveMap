import { describe, expect, it } from 'vitest'
import { mainLayout } from './fullWindow'
import type { PageWidth } from './pageWidth'

describe('mainLayout', () => {
  const fullWindow = { maxWidth: false, disableGutters: true, py: 0 }
  const column = (maxWidth: PageWidth) => ({
    maxWidth,
    disableGutters: false,
    py: 4,
  })

  it.each([
    ['no request, pages shown', 'md', false, true, column('md')],
    ['no request, pages shown, wide', 'lg', false, true, column('lg')],
    ['no request, pages hidden', 'lg', false, false, column('lg')],
    ['a request, pages shown', 'lg', true, true, fullWindow],
    [
      'a request from a page hidden behind the sign-in page',
      'lg',
      true,
      false,
      column('lg'),
    ],
  ] as const)('%s', (_case, pageWidth, requested, pagesVisible, expected) => {
    expect(mainLayout(pageWidth, requested, pagesVisible)).toEqual(expected)
  })
})
