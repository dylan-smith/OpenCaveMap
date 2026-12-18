import MenuItem from '@mui/material/MenuItem'
import { addUnsurveyedLine } from '../map/unsurveyedLinePlacing'
import type { EmptySpaceMenuContents } from './emptySpaceMenuState'
import PointerMenu from './PointerMenu'

// The menu open at the pointer on the segment map's empty space, named for the segment map, holding one item, focused,
// "Add unsurveyed line", which starts placing one as the segment map's button does, and is disabled where the button
// is. Escape or a click elsewhere closes it with no change.
function EmptySpaceMenu({
  menu,
  onChoose,
  onClose,
}: {
  menu: EmptySpaceMenuContents | null
  onChoose: () => void
  onClose: () => void
}) {
  return (
    menu && (
      <PointerMenu
        at={menu.at}
        label="Segment map"
        labelHidden
        onClose={onClose}
      >
        <MenuItem disabled={!menu.placing.enabled} onClick={onChoose}>
          {addUnsurveyedLine}
        </MenuItem>
      </PointerMenu>
    )
  )
}

export default EmptySpaceMenu
