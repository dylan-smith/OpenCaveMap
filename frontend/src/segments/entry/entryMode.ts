import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useState } from 'react'
import { theme } from '../../theme'
import { switchWithTransition } from './modeTransition'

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

// Whether map mode is on the screen: the mode is map mode and a segment has loaded to show in it. While loading, and
// with nothing to show, the screen shows neither mode.
export function mapShown(
  mode: EntryMode,
  loading: boolean,
  loaded: boolean,
): boolean {
  return mode === 'map' && !loading && loaded
}

// The entry screen's mode. It is screen state: not in the address, and not kept between visits. "Wide" is the width at
// which the segment map moves beside the form, so map mode is only on a screen that already has room beside it. A
// screen narrowed while in map mode drops to edit mode, and one widened again stays in edit mode. Escape in map mode
// returns to edit mode. The app renders only in the browser, where the width is read on the first render, so the
// starting mode is right from the start. focusOnceShown moves to a form's field once the render that shows it has
// happened (see useReadingKeys), which is how switching to edit mode lands on a field. A switch the user makes is
// animated (see switchWithTransition), and the drop to edit mode on a narrowed screen is not.
export function useEntryMode(
  saved: boolean,
  focusOnceShown: (field: string) => void,
) {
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
        switchWithTransition(() => setChosen('edit'))
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mode])

  return {
    mode,
    // null on a narrow screen, where the small segment map isn't a control.
    enlarge: wide ? () => switchWithTransition(() => setChosen('map')) : null,
    // Lands on field, such as a row's first reading, or at the top with nothing focused when it is null.
    edit: (field: string | null) => {
      if (field !== null) {
        focusOnceShown(field)
      }
      switchWithTransition(() => setChosen('edit'))
    },
  }
}
