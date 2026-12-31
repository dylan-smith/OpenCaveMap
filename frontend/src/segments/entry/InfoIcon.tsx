import InfoOutlined from '@mui/icons-material/InfoOutlined'
import Box from '@mui/material/Box'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import Tooltip from '@mui/material/Tooltip'
import { useInfoTooltip } from './infoTooltip'
import { visuallyHidden } from './visuallyHidden'

// What more there is to say about a row or the segment in the dense list, such as its note, or that a shot is a jump
// shot: an icon that shows the text in full in a tooltip (see useInfoTooltip). A screen reader reads the same text from
// hidden text beside it instead, after the name given, if any, so the icon and the tooltip are hidden from it, and the
// icon is out of the Tab order, so it adds no Tab stop to the list.
function InfoIcon({ text, name }: { text: string; name?: string }) {
  const tooltip = useInfoTooltip()
  return (
    <>
      <Box component="span" sx={visuallyHidden}>
        {name ? `${name}: ${text}` : text}
      </Box>
      <ClickAwayListener
        onClickAway={tooltip.clickedElsewhere}
        mouseEvent={tooltip.pinned ? 'onClick' : false}
        touchEvent={tooltip.pinned ? 'onTouchEnd' : false}
      >
        <Tooltip
          title={text}
          open={tooltip.open}
          onOpen={tooltip.pointerEntered}
          onClose={tooltip.pointerLeft}
          disableFocusListener
          disableTouchListener
          placement="right"
          slotProps={{
            popper: { 'aria-hidden': true },
            // Long text wraps, and keeps its line breaks.
            tooltip: { sx: { whiteSpace: 'pre-wrap' } },
          }}
        >
          <Box
            component="span"
            aria-hidden
            data-testid="info-icon"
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

export default InfoIcon
