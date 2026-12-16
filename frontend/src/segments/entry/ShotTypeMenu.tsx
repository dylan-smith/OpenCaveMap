import Check from '@mui/icons-material/Check'
import ListItemIcon from '@mui/material/ListItemIcon'
import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Popover from '@mui/material/Popover'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ShotType } from '../api'
import { shotTypes } from './segmentDraft'
import type { MenuContents } from './shotTypeMenuState'

// The shot type menu, open at the pointer on a shot of the segment map: headed with the shot's label, which names the
// menu, and listing the shot types the Type dropdown offers, with the shot's own ticked and focused. Escape or a click
// elsewhere closes it with no change. The heading is outside the menu's list, so the list holds only its items.
function ShotTypeMenu({
  menu,
  onChoose,
  onClose,
}: {
  menu: MenuContents | null
  onChoose: (type: ShotType) => void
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
        <MenuList
          aria-labelledby={headingId}
          autoFocusItem
          variant="selectedMenu"
          dense
        >
          {shotTypes.map(({ value, name }) => (
            <MenuItem
              key={value}
              role="menuitemradio"
              aria-checked={value === menu.type}
              selected={value === menu.type}
              onClick={() => onChoose(value)}
            >
              <ListItemIcon>
                {value === menu.type && <Check fontSize="small" />}
              </ListItemIcon>
              {name}
            </MenuItem>
          ))}
        </MenuList>
      </Popover>
    )
  )
}

export default ShotTypeMenu
