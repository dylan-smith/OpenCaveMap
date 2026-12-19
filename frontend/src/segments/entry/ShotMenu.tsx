import MenuItem from '@mui/material/MenuItem'
import type { LineMarkerType } from '../api'
import PointerMenu from './PointerMenu'
import type { MenuContents } from './shotMenuState'

// The shot's menu, open at the pointer on a shot of the segment map: headed with the shot's label, which names the
// menu, and holding the item edit mode's shot menu holds, focused, which marks the shot as the other type, then one for
// each type of line marker, which adds one where the shot was clicked. Escape or a click elsewhere closes it with no
// change.
function ShotMenu({
  menu,
  onChoose,
  onAddLineMarker,
  onClose,
}: {
  menu: MenuContents | null
  onChoose: () => void
  onAddLineMarker: (type: LineMarkerType) => void
  onClose: () => void
}) {
  return (
    menu && (
      <PointerMenu at={menu.at} label={menu.label} onClose={onClose}>
        <MenuItem onClick={onChoose}>{menu.item.text}</MenuItem>
        {menu.additions.map((addition) => (
          <MenuItem
            key={addition.type}
            onClick={() => onAddLineMarker(addition.type)}
          >
            {addition.text}
          </MenuItem>
        ))}
      </PointerMenu>
    )
  )
}

export default ShotMenu
