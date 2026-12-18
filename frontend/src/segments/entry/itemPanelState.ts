import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'
import type { Draft } from './segmentDraft'

// Where a panel on an item of the segment map, such as a line marker, was opened: the item's key, and the place on the
// page it is anchored at.
export type PanelPlace = { key: string; at: Point }

// The panel map mode opens on an item of the segment map, to change or remove it. contents gives what the open panel
// shows, with the item's key and the row of its shot, or null when no panel is open or its item has gone from the
// draft. opened opens it on the item with this key, anchored at a place on the page. changed applies a change to the
// panel's item as it is made, through changeItem, and leaves the panel open. removed removes the item, through
// removeItem, asking nothing, and closes the panel. closed closes it. The panel is map mode's, so any change of mode
// closes it (see useModeChange).
export function useMapItemPanel<
  Contents extends { key: string; shotRow: string },
  Change,
>(
  draft: Draft | null,
  mode: EntryMode,
  contents: (draft: Draft | null, place: PanelPlace | null) => Contents | null,
  changeItem: (key: string, change: Change) => void,
  removeItem: (key: string) => void,
) {
  const [place, setPlace] = useState<PanelPlace | null>(null)
  useModeChange(mode, () => setPlace(null))
  const panel = contents(draft, place)

  return {
    panel,
    opened: (key: string, at: Point) => setPlace({ key, at }),
    changed: (change: Change) => {
      if (panel !== null) {
        changeItem(panel.key, change)
      }
    },
    removed: () => {
      if (panel !== null) {
        removeItem(panel.key)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}
