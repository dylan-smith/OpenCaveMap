import { afterEach, describe, expect, it, vi } from 'vitest'
import { switchWithTransition } from './modeTransition'

// jsdom has neither view transitions nor matchMedia, so each test gives the browser what it needs.
function browser(viewTransitions: boolean, reduceMotion: boolean) {
  const startViewTransition = vi.fn((callback: () => void) => {
    callback()
  })
  if (viewTransitions) {
    Object.defineProperty(document, 'startViewTransition', {
      value: startViewTransition,
      configurable: true,
    })
  }
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduceMotion && query === '(prefers-reduced-motion: reduce)',
  }))
  return startViewTransition
}

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
  vi.unstubAllGlobals()
})

describe('switchWithTransition', () => {
  it.each([
    ['without view transitions', false, false, false],
    ['set to reduce motion', true, true, false],
    ['with view transitions', true, false, true],
  ] as const)(
    'switches in a browser %s, animating: %s',
    (_, viewTransitions, reduceMotion, animated) => {
      const startViewTransition = browser(viewTransitions, reduceMotion)
      const update = vi.fn()

      switchWithTransition(update)

      expect(update).toHaveBeenCalledOnce()
      expect(startViewTransition).toHaveBeenCalledTimes(animated ? 1 : 0)
    },
  )
})
