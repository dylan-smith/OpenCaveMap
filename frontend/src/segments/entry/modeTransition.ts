import { flushSync } from 'react-dom'

// Switches the entry screen's mode with update, animating the change as a view transition: the browser moves each
// element named with viewTransitionName from where it was to where it is now, so the segment map grows into map mode
// and shrinks back. A browser without view transitions, or one set to reduce motion, switches at once. The update is
// committed inside the transition, so the browser captures the new mode as its end.
export function switchWithTransition(update: () => void) {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update()
    return
  }
  document.startViewTransition(() => flushSync(update))
}
