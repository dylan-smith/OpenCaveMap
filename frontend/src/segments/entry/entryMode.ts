import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { theme } from '../../theme'

// The entry screen's two modes: edit mode is the form with the small segment map beside it, and map mode the segment
// map large with the readings beside it as a dense list.
export type EntryMode = 'edit' | 'map'

// A saved segment opens in map mode, to look at, and a new one in edit mode, to type into. Map mode needs a wide screen.
export function startingMode(saved: boolean, wide: boolean): EntryMode {
  return saved && wide ? 'map' : 'edit'
}

// A screen that stops being wide while in map mode shows edit mode.
export function shownMode(mode: EntryMode, wide: boolean): EntryMode {
  return wide ? mode : 'edit'
}

// Enter or Space activates a control that isn't a button element, as they would a button.
export function activateOnKey(onActivate: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onActivate()
    }
  }
}

// The entry screen's mode. It is screen state: not in the address, and not kept between visits. "Wide" is the width at
// which the segment map moves beside the form, so map mode is only on a screen that already has room beside it. A
// screen narrowed while in map mode drops to edit mode, and one widened again stays in edit mode. Escape in map mode
// returns to edit mode.
export function useEntryMode(saved: boolean) {
  const wide = useMediaQuery(theme.breakpoints.up('lg'))
  const [chosen, setChosen] = useState<EntryMode>(() =>
    startingMode(saved, wide),
  )
  const mode = shownMode(chosen, wide)
  if (mode !== chosen) {
    setChosen(mode)
  }

  useEffect(() => {
    if (mode !== 'map') {
      return
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setChosen('edit')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mode])

  return {
    mode,
    // null on a narrow screen, where the small segment map isn't a control.
    enlarge: wide ? () => setChosen('map') : null,
    edit: () => setChosen('edit'),
  }
}

export type EntryModeState = ReturnType<typeof useEntryMode>
