import MenuItem from '@mui/material/MenuItem'
import { Link } from 'react-router'
import PointerMenu from '../segments/entry/PointerMenu'
import type { StationMenuAction, StationMenuContents } from './stationMenu'

// The menu on a station of the project map, open at the pointer: headed with the station's label, which names the
// menu, and holding its items, each a link to the page it opens or an action reported through onAction (see
// stationMenu). Escape or a click elsewhere closes it.
function ProjectMapStationMenu({
  menu,
  onClose,
  onAction,
}: {
  menu: StationMenuContents | null
  onClose: () => void
  onAction: (action: StationMenuAction) => void
}) {
  return (
    menu && (
      <PointerMenu at={menu.at} label={menu.label} onClose={onClose}>
        {menu.items.map((item) =>
          'to' in item ? (
            <MenuItem key={item.text} component={Link} to={item.to}>
              {item.text}
            </MenuItem>
          ) : (
            <MenuItem key={item.text} onClick={() => onAction(item.action)}>
              {item.text}
            </MenuItem>
          ),
        )}
      </PointerMenu>
    )
  )
}

export default ProjectMapStationMenu
