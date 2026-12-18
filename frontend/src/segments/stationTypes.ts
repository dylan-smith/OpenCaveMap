import type { StationType } from './api'

// What the app says and draws for a station of one type.
type StationTypeLook = {
  // Its name in a station menu's "Mark as …" and "Unmark as …" items, or null for a type with no item of its own.
  menuName: string | null
  // What a row says of the station wherever it describes the row in words (see rowMarks), or null for nothing.
  rowMark: string | null
  // Whether the segment map draws the station as a bar across its shot in place of its dot (see endOfLineBar).
  bar: boolean
  // The text the segment map draws beside the station's dot (see stationLabel), or null for none.
  label: string | null
}

// Each station type's look, in one place, in the order a station's menu lists their items.
export const stationTypes: Record<StationType, StationTypeLook> = {
  none: { menuName: null, rowMark: null, bar: false, label: null },
  endOfLine: {
    menuName: 'end of line',
    rowMark: 'End of line',
    bar: true,
    label: null,
  },
  t: { menuName: 'T', rowMark: null, bar: false, label: 'T' },
}

// Every station type, in the order above.
export const allStationTypes = Object.keys(stationTypes) as StationType[]
