import MenuItem from '@mui/material/MenuItem'
import { addUnsurveyedLine } from '../map/unsurveyedLinePlacing'
import type { EmptySpaceMenuContents } from './emptySpaceMenuState'
import PointerMenu from './PointerMenu'

// The menu open at the pointer on a map's empty space, named for the map by label, holding one item, focused,
// "Add unsurveyed line", which starts placing one as the map's button does, and is disabled where the button
// is. Escape or a click elsewhere closes it with no change.
function EmptySpaceMenu({
  menu,
  label,
  onChoose,
  onClose,
}: {
  menu: EmptySpaceMenuContents | null
  label: string
  onChoose: () => void
  onClose: () => void
}) {
  return (
    menu && (
      <PointerMenu at={menu.at} label={label} labelHidden onClose={onClose}>
        <MenuItem disabled={!menu.placing.enabled} onClick={onChoose}>
          {addUnsurveyedLine}
        </MenuItem>
      </PointerMenu>
    )
  )
}

export default EmptySpaceMenu
