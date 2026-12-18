import { useState } from 'react'
import type { Point } from '../map/stationPositions'
import { endOfLineToggle } from './endOfLineToggle'
import type { EntryMode } from './entryMode'
import { useModeChange } from './modeChange'
import { openWaterToggle } from './openWaterToggle'
import { mapTargetRow } from './rowFocus'
import { stationLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Where a station's menu was opened: the row of the station clicked on the segment map, and the pointer's place on the
// page.
export type StationMenuPlace = { row: string; at: Point }

// A yes/no a surveyor marks on a station, named as the draft's station names it.
export type StationMark = 'openWater' | 'endOfLine'

// One item of a station's menu: its wording, the mark it changes and the value choosing it sets.
export type StationMenuItem = {
  text: string
  mark: StationMark
  value: boolean
}

// What an open station's menu shows: the station's label, its items, for open water (see openWaterToggle) and under it
// for end of line (see endOfLineToggle), and where it is anchored. Null when no menu is open, or its station has gone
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
  const station = draft.stations[index]
  const openWater = openWaterToggle(station.openWater)
  const endOfLine = endOfLineToggle(station.endOfLine)
  const items: StationMenuItem[] = [
    { text: openWater.text, mark: 'openWater', value: openWater.openWater },
    { text: endOfLine.text, mark: 'endOfLine', value: endOfLine.endOfLine },
  ]
  return {
    row: place.row,
    label: stationLabel(draft, index),
    items,
    at: place.at,
  }
}

export type StationMenuContents = NonNullable<ReturnType<typeof stationMenu>>

// The menu map mode opens on a station clicked or tapped on the segment map. stationClicked opens it on the station, by
// its position along the segment, where the pointer was. chosen sets the mark an item changes on the menu's station to
// the item's value, through markStation, and closes the menu. closed closes it with no change. The menu is map mode's,
// so any change of mode closes it (see useModeChange).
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
    chosen: (item: StationMenuItem) => {
      if (menu !== null) {
        markStation(menu.row, item.mark, item.value)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type StationMenuState = ReturnType<typeof useStationMenu>
