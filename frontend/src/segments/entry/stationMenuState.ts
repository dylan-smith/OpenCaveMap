import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'
import { mapTargetRow } from './rowFocus'
import { stationLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'
import { stationMarkItems } from './stationMarks'
import type { StationMark, StationMarkItem } from './stationMarks'

// Where a station's menu was opened: the row of the station clicked on the segment map, and the pointer's place on the
// page.
export type StationMenuPlace = { row: string; at: Point }

// What an open station's menu shows: the station's label, its items for its marks (see stationMarkItems), and where it
// is anchored. Null when no menu is open, or its station has gone
// from the draft.
export function stationMenu(
  draft: Draft | null,
  place: StationMenuPlace | null,
) {
  if (draft === null || place === null) {
    return null
  }
  const index = draft.stations.findIndex((station) => station.key === place.row)
  if (index < 0) {
    return null
  }
  return {
    row: place.row,
    label: stationLabel(draft, index),
    items: stationMarkItems(draft.stations[index]),
    at: place.at,
  }
}

export type StationMenuContents = NonNullable<ReturnType<typeof stationMenu>>

// The menu map mode opens on a station clicked or tapped on the segment map. stationClicked opens it on the station, by
// its position along the segment, where the pointer was. chosen sets the mark an item changes on the menu's station to
// the item's value, through markStation (see updateStationMark), and closes the menu. closed closes it with no change.
// The menu is map mode's, so any change of mode closes it (see useModeChange).
export function useStationMenu(
  draft: Draft | null,
  mode: EntryMode,
  markStation: (row: string, mark: StationMark, value: boolean) => void,
) {
  const [place, setPlace] = useState<StationMenuPlace | null>(null)
  useModeChange(mode, () => setPlace(null))
  const menu = stationMenu(draft, place)

  return {
    menu,
    stationClicked: (station: number, at: Point) => {
      const row = draft === null ? null : mapTargetRow(draft, { station })
      if (row !== null) {
        setPlace({ row, at })
      }
    },
    chosen: (item: StationMarkItem) => {
      if (menu !== null) {
        markStation(menu.row, item.mark, item.value)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type StationMenuState = ReturnType<typeof useStationMenu>
