import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Popover from '@mui/material/Popover'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { StationMenuContents } from './stationMenuState'

// The station's menu, open at the pointer on a station of the segment map: headed with the station's label, which names
// the menu, and holding the items edit mode's station menu holds for open water, focused, and for end of line under it,
// which each mark or unmark the station. Escape or a click elsewhere closes it with no change. The heading is outside
// the menu's list, so the list holds only its items.
function StationMenu({
  menu,
  onOpenWater,
  onEndOfLine,
  onClose,
}: {
  menu: StationMenuContents | null
  onOpenWater: () => void
  onEndOfLine: () => void
  onClose: () => void
}) {
  const headingId = useId()
  return (
    menu && (
      <Popover
        open
        anchorReference="anchorPosition"
        anchorPosition={{ top: menu.at.y, left: menu.at.x }}
        onClose={onClose}
        // A popup outside the page's landmarks, named like its menu.
        slotProps={{
          paper: { role: 'dialog', 'aria-labelledby': headingId },
        }}
      >
        <Typography
          id={headingId}
          variant="subtitle2"
          sx={{ px: 2, pt: 1.5, pb: 0.5 }}
        >
          {menu.label}
        </Typography>
        <MenuList aria-labelledby={headingId} autoFocusItem dense>
          <MenuItem onClick={onOpenWater}>{menu.openWater.text}</MenuItem>
          <MenuItem onClick={onEndOfLine}>{menu.endOfLine.text}</MenuItem>
        </MenuList>
      </Popover>
    )
  )
}

export default StationMenu
