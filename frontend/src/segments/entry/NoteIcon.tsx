import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Box from '@mui/material/Box'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import Tooltip from '@mui/material/Tooltip'
import { useNoteTooltip } from './noteTooltip'
import { visuallyHidden } from './visuallyHidden'

// A note in the dense list, a row's or the segment's: an icon that shows the full note in a tooltip (see
// useNoteTooltip). A screen reader reads the note from hidden text beside it instead, after the name given, if any, so
// the icon and the tooltip are hidden from it, and the icon is out of the Tab order, which keeps the list one Tab stop.
function NoteIcon({ note, name }: { note: string; name?: string }) {
  const tooltip = useNoteTooltip()
  return (
    <>
      <Box component="span" sx={visuallyHidden}>
        {name ? `${name}: ${note}` : note}
      </Box>
      <ClickAwayListener
        onClickAway={tooltip.clickedElsewhere}
        mouseEvent={tooltip.pinned ? 'onClick' : false}
        touchEvent={tooltip.pinned ? 'onTouchEnd' : false}
      >
        <Tooltip
          title={note}
          open={tooltip.open}
          onOpen={tooltip.pointerEntered}
          onClose={tooltip.pointerLeft}
          disableFocusListener
          disableTouchListener
          placement="right"
          slotProps={{
            popper: { 'aria-hidden': true },
            // Long notes wrap, and keep any line breaks.
            tooltip: { sx: { whiteSpace: 'pre-wrap' } },
          }}
        >
          <Box
            component="span"
            aria-hidden
            data-testid="note-icon"
            onClick={tooltip.clicked}
            sx={{
              display: 'inline-flex',
              verticalAlign: 'middle',
              color: 'text.secondary',
              '&:hover': { color: 'primary.main' },
            }}
          >
            <InfoOutlined sx={{ fontSize: 16 }} />
          </Box>
        </Tooltip>
      </ClickAwayListener>
    </>
  )
}

export default NoteIcon
