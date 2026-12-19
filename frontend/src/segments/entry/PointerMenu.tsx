import MenuList from '@mui/material/MenuList'
import Popover from '@mui/material/Popover'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ReactNode } from 'react'
import type { Point } from '../map/stationPositions'

// A menu map mode opens at the pointer on the segment map, at a place on the page, holding children, its items, of which
// the first is focused. It is named label, shown as its heading, or, with labelHidden, only to assistive technology.
// The heading is outside the menu's list, so the list holds only its items. Escape or a click elsewhere closes it
// through onClose.
function PointerMenu({
  at,
  label,
  labelHidden = false,
  onClose,
  children,
}: {
  at: Point
  label: string
  labelHidden?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const headingId = useId()
  const name = labelHidden
    ? { 'aria-label': label }
    : { 'aria-labelledby': headingId }
  return (
    <Popover
      open
      anchorReference="anchorPosition"
      anchorPosition={{ top: at.y, left: at.x }}
      onClose={onClose}
      // A popup outside the page's landmarks, named like its menu.
      slotProps={{ paper: { role: 'dialog', ...name } }}
    >
      {!labelHidden && (
        <Typography
          id={headingId}
          variant="subtitle2"
          sx={{ px: 2, pt: 1.5, pb: 0.5 }}
        >
          {label}
        </Typography>
      )}
      <MenuList {...name} autoFocusItem dense>
        {children}
      </MenuList>
    </Popover>
  )
}

export default PointerMenu
