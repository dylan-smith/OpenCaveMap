import MenuItem from '@mui/material/MenuItem'
import PointerMenu from './PointerMenu'
import type { StationMarkItem } from './stationMarks'
import type { StationMenuContents } from './stationMenuState'

// The station's menu, open at the pointer on a station of the segment map: headed with the station's label, which names
// the menu, and holding the items edit mode's station menu holds for open water, focused, and for end of line under it,
// which each mark or unmark the station through onChoose. Escape or a click elsewhere closes it with no change.
function StationMenu({
  menu,
  onChoose,
  onClose,
}: {
  menu: StationMenuContents | null
  onChoose: (item: StationMarkItem) => void
  onClose: () => void
}) {
  return (
    menu && (
      <PointerMenu at={menu.at} label={menu.label} onClose={onClose}>
        {menu.items.map((item) => (
          <MenuItem key={item.mark} onClick={() => onChoose(item)}>
            {item.text}
          </MenuItem>
        ))}
      </PointerMenu>
    )
  )
}

export default StationMenu
