import type { EmptySpaceMenuState } from './emptySpaceMenuState'
import type { LineMarkerPanelState } from './lineMarkerPanelState'
import type { ShotMenuState } from './shotMenuState'
import type { StationMenuState } from './stationMenuState'
import type { UnsurveyedLinePanelState } from './unsurveyedLinePanelState'

// What map mode opens over the segment map: a shot's menu (see useShotMenu), a station's menu (see useStationMenu), a
// line marker's panel (see useLineMarkerPanel), an unsurveyed line's panel (see useUnsurveyedLinePanel) and the empty
// space's menu (see useEmptySpaceMenu).
export type MapPopups = {
  shotMenu: ShotMenuState
  stationMenu: StationMenuState
  lineMarkerPanel: LineMarkerPanelState
  unsurveyedLinePanel: UnsurveyedLinePanelState
  emptySpaceMenu: EmptySpaceMenuState
}

// The row the open popup is about: the station's or shot's whose menu is open, or the shot's whose line marker's or
// unsurveyed line's panel is open, or null where none of those is open, as with the empty space's menu.
export function openPopupRow({
  shotMenu,
  stationMenu,
  lineMarkerPanel,
  unsurveyedLinePanel,
}: MapPopups): string | null {
  return (
    shotMenu.menu?.row ??
    stationMenu.menu?.row ??
    lineMarkerPanel.panel?.shotRow ??
    unsurveyedLinePanel.panel?.shotRow ??
    null
  )
}
