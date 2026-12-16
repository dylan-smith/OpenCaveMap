import { useId } from 'react'
import type { Ref } from 'react'
import MoreVert from '@mui/icons-material/MoreVert'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import type { RowMenuState } from './rowMenuState'

type RowMenuItem = {
  text: string
  onChoose: () => void
  disabled?: boolean
  // Shown in the error colour, as an action that takes something away.
  destructive?: boolean
}

// The ellipsis button at the end of a row in edit mode, and the menu of the row's occasional actions it opens. The
// row gives the items, the button's name, which says which row it acts on, since every row has one, and the menu's
// state, which the row keeps so its readings can open it with Alt+M (see useRowMenu). The menu has no heading, and is
// named by its button. Like the notes, the button is out of the Tab order, so Tab keeps to the readings. Choosing an
// item closes the menu, then does the item's action.
function RowMenu({
  name,
  items,
  menu,
  buttonRef,
}: {
  name: string
  items: RowMenuItem[]
  menu: RowMenuState
  buttonRef: Ref<HTMLButtonElement>
}) {
  const id = useId()
  const open = menu.anchor !== null
  return (
    <>
      <IconButton
        ref={buttonRef}
        id={`${id}-button`}
        size="small"
        tabIndex={-1}
        aria-label={name}
        aria-haspopup="true"
        aria-expanded={open || undefined}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={menu.openFromButton}
        sx={{ mt: 0.5 }}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      <Menu
        id={`${id}-menu`}
        anchorEl={menu.anchor}
        open={open}
        onClose={menu.close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        // A popup outside the page's landmarks, named like its menu, as the shot type menu's is.
        slotProps={{
          paper: { role: 'dialog', 'aria-labelledby': `${id}-button` },
          list: { 'aria-labelledby': `${id}-button`, dense: true },
        }}
      >
        {items.map(({ text, onChoose, disabled, destructive }) => (
          <MenuItem
            key={text}
            disabled={disabled}
            onClick={() => menu.choose(onChoose)}
            sx={destructive ? { color: 'error.main' } : undefined}
          >
            {text}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export default RowMenu
