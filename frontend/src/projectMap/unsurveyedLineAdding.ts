import { useState } from 'react'
import type { UnitSystem } from '../projects/api'
import type { EmptySpaceMenuContents } from '../segments/entry/emptySpaceMenuState'
import type { Point } from '../segments/map/stationPositions'
import { placingButton } from '../segments/map/unsurveyedLinePlacing'
import type { PlacingState } from '../segments/map/unsurveyedLinePlacing'
import type { LaidOutSegment } from './groupLayout'
import { newItemId } from './itemSaves'
import {
  keptPlacing,
  onItsSegment,
  placingShown,
  segmentGuideText,
} from './segmentPlacing'
import type { KeptPlacing, SegmentUnsurveyedLine } from './segmentPlacing'
import type { ProjectMapPlacing } from './segmentsDrawing'

// Adding an unsurveyed line on the project map: the menu a click or tap on empty space opens, and placing the line by
// eye, which the menu and the drawing's own button both start, as on a segment map (see useEmptySpaceMenu). laidOut is
// the segments as they are drawn, and disabled is whether nothing can be added, as while connecting: emptyClicked is
// then undefined, so a click on empty space does nothing, and the button is disabled. menu is the open menu's contents,
// or null, placingChosen presses the button from it, and menuClosed closes it. placing is what the drawing places with,
// which calls placed with each line placed, off the nearest shot of any segment. ended ends placing, leaving nothing
// placed, as another menu opening does.
export function useUnsurveyedLineAdding(
  laidOut: LaidOutSegment[],
  unitSystem: UnitSystem,
  disabled: boolean,
  placed: (line: SegmentUnsurveyedLine) => void,
) {
  const [menuAt, setMenuAt] = useState<Point | null>(null)
  const [kept, setKept] = useState<KeptPlacing | null>(null)
  const state: PlacingState = [
    placingShown(laidOut, kept),
    (next) =>
      setKept((last) =>
        keptPlacing(
          laidOut,
          typeof next === 'function' ? next(placingShown(laidOut, last)) : next,
        ),
      ),
  ]
  const button = placingButton(
    state,
    laidOut.flatMap(({ positions }) => positions),
  )
  const menu: EmptySpaceMenuContents | null = menuAt && {
    at: menuAt,
    placing: button,
  }
  const placing: ProjectMapPlacing = {
    state,
    placed: (line) => {
      const onSegment = onItsSegment(laidOut, line, newItemId())
      if (onSegment !== null) {
        placed(onSegment)
      }
    },
    guideText: (guide) => segmentGuideText(guide, unitSystem),
    disabled,
  }

  return {
    menu,
    emptyClicked: disabled ? undefined : setMenuAt,
    placingChosen: () => {
      button.press()
      setMenuAt(null)
    },
    menuClosed: () => setMenuAt(null),
    placing,
    ended: () => setKept(null),
  }
}
