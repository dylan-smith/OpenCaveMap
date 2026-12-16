import { useId, useState } from 'react'
import MoreVert from '@mui/icons-material/MoreVert'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'

type RowMenuItem = {
  label: string
  onChoose: () => void
  disabled?: boolean
  // Shown in the error colour, as an action that takes something away.
  destructive?: boolean
}

// The ellipsis button at the end of a row in edit mode, and the menu of the row's occasional actions it opens. The
// row gives the items and the button's name, which says which row it acts on, since every row has one. The menu has
// no heading, and is named by its button. Like the notes, the button is out of the Tab order, so Tab keeps to the
// readings. Choosing an item closes the menu, then does the item's action.
function RowMenu({ name, items }: { name: string; items: RowMenuItem[] }) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const open = anchor !== null
  return (
    <>
      <IconButton
        id={`${id}-button`}
        size="small"
        tabIndex={-1}
        aria-label={name}
        aria-haspopup="true"
        aria-expanded={open || undefined}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ mt: 0.5 }}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      <Menu
        id={`${id}-menu`}
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        // A popup outside the page's landmarks, named like its menu, as the shot type menu's is.
        slotProps={{
          paper: { role: 'dialog', 'aria-labelledby': `${id}-button` },
          list: { 'aria-labelledby': `${id}-button`, dense: true },
        }}
      >
        {items.map(({ label, onChoose, disabled, destructive }) => (
          <MenuItem
            key={label}
            disabled={disabled}
            onClick={() => {
              setAnchor(null)
              onChoose()
            }}
            sx={destructive ? { color: 'error.main' } : undefined}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export default RowMenu
