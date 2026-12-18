import type { ArrowPanelState } from './arrowPanelState'
import type { ShotMenuState } from './shotMenuState'
import type { StationMenuState } from './stationMenuState'
import type { UnsurveyedLinePanelState } from './unsurveyedLinePanelState'

// What map mode opens over the segment map: a shot's menu (see useShotMenu), a station's menu (see useStationMenu), an
// arrow's panel (see useArrowPanel) and an unsurveyed line's panel (see useUnsurveyedLinePanel).
export type MapPopups = {
  shotMenu: ShotMenuState
  stationMenu: StationMenuState
  arrowPanel: ArrowPanelState
  unsurveyedLinePanel: UnsurveyedLinePanelState
}

// The row the open popup is about: the station's or shot's whose menu is open, or the shot's whose arrow's or
// unsurveyed line's panel is open, or null where none is open.
export function openPopupRow({
  shotMenu,
  stationMenu,
  arrowPanel,
  unsurveyedLinePanel,
}: MapPopups): string | null {
  return (
    shotMenu.menu?.row ??
    stationMenu.menu?.row ??
    arrowPanel.panel?.shotRow ??
    unsurveyedLinePanel.panel?.shotRow ??
    null
  )
}
