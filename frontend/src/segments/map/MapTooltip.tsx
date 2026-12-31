import Tooltip from '@mui/material/Tooltip'
import type { ReactElement } from 'react'

// The tooltip of a map's drawing, its child: text beside the pointer, which it follows, with a line for each line of
// text, and none without text. It is shown and hidden by the hover the map reports, not by listeners of its own. It is
// hidden from assistive technology: it repeats what the screen around the map says in full.
function MapTooltip({
  text = '',
  children,
}: {
  text?: string
  children: ReactElement
}) {
  return (
    <Tooltip
      title={text}
      open={text !== ''}
      followCursor
      disableHoverListener
      disableFocusListener
      disableTouchListener
      slotProps={{
        popper: { 'aria-hidden': true },
        transition: { timeout: 0 },
        tooltip: { sx: { whiteSpace: 'pre-line' } },
      }}
    >
      {children}
    </Tooltip>
  )
}

export default MapTooltip
