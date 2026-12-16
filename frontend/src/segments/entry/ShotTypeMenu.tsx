import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Popover from '@mui/material/Popover'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { MenuContents } from './shotTypeMenuState'

// The shot's menu, open at the pointer on a shot of the segment map: headed with the shot's label, which names the
// menu, and holding the item edit mode's shot menu holds, focused, which marks the shot as the other type, and one that
// adds an arrow where the shot was clicked. Escape or a click elsewhere closes it with no change. The heading is
// outside the menu's list, so the list holds only its items.
function ShotTypeMenu({
  menu,
  onChoose,
  onAddArrow,
  onClose,
}: {
  menu: MenuContents | null
  onChoose: () => void
  onAddArrow: () => void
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
          <MenuItem onClick={onChoose}>{menu.item.text}</MenuItem>
          <MenuItem onClick={onAddArrow}>Add arrow here</MenuItem>
        </MenuList>
      </Popover>
    )
  )
}

export default ShotTypeMenu
