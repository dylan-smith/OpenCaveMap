import type { KeyboardEvent } from 'react'

// Enter or Space activates a control that isn't a button element, as they would a button.
export function activateOnKey(onActivate: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onActivate()
    }
  }
}
