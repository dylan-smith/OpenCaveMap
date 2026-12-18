import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Popover from '@mui/material/Popover'
import type { EmptySpaceMenuContents } from './emptySpaceMenuState'

const name = 'Segment map'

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
      <Popover
        open
        anchorReference="anchorPosition"
        anchorPosition={{ top: menu.at.y, left: menu.at.x }}
        onClose={onClose}
        // A popup outside the page's landmarks, named like its menu.
        slotProps={{ paper: { role: 'dialog', 'aria-label': name } }}
      >
        <MenuList aria-label={name} autoFocusItem dense>
          <MenuItem disabled={!menu.placing.enabled} onClick={onChoose}>
            Add unsurveyed line
          </MenuItem>
        </MenuList>
      </Popover>
    )
  )
}

export default EmptySpaceMenu
