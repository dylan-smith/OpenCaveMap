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

// What an open station's menu shows: the station's label, its item for open water (see openWaterToggle) and its item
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
  return index < 0
    ? null
    : {
        row: place.row,
        label: stationLabel(draft, index),
        openWater: openWaterToggle(draft.stations[index].openWater),
        endOfLine: endOfLineToggle(draft.stations[index].endOfLine),
        at: place.at,
      }
}

export type StationMenuContents = NonNullable<ReturnType<typeof stationMenu>>

// The menu map mode opens on a station clicked or tapped on the segment map. stationClicked opens it on the station, by
// its position along the segment, where the pointer was. openWaterChosen marks or unmarks the menu's station as in open
// water, as its item says, through markOpenWater (see updateOpenWater), and endOfLineChosen as an end of line, through
// markEndOfLine (see updateEndOfLine), and each closes the menu. closed closes it with no change. The menu is map
// mode's, so any change of mode closes it (see useModeChange).
export function useStationMenu(
  draft: Draft | null,
  mode: EntryMode,
  markOpenWater: (row: string, openWater: boolean) => void,
  markEndOfLine: (row: string, endOfLine: boolean) => void,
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
    openWaterChosen: () => {
      if (menu !== null) {
        markOpenWater(menu.row, menu.openWater.openWater)
      }
      setPlace(null)
    },
    endOfLineChosen: () => {
      if (menu !== null) {
        markEndOfLine(menu.row, menu.endOfLine.endOfLine)
      }
      setPlace(null)
    },
    closed: () => setPlace(null),
  }
}

export type StationMenuState = ReturnType<typeof useStationMenu>
