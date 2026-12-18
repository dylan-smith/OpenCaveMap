import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Popover from '@mui/material/Popover'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { UnsurveyedLinePanelContents } from './unsurveyedLinePanelState'

// The most a note on an unsurveyed line can hold, as the API takes it.
const noteMaxLength = 500

// An unsurveyed line's panel, open at the line on the segment map: headed with the shot it is off, which names the
// panel, then how far it is off the surveyed line and which way it heads, as text that can't be typed, and its note,
// reported as it is typed. Remove removes the line, asking nothing. Escape or a click elsewhere closes it.
function UnsurveyedLinePanel({
  panel,
  onNoteChange,
  onRemove,
  onClose,
}: {
  panel: UnsurveyedLinePanelContents | null
  onNoteChange: (note: string) => void
  onRemove: () => void
  onClose: () => void
}) {
  const headingId = useId()
  return (
    panel && (
      <Popover
        open
        anchorReference="anchorPosition"
        anchorPosition={{ top: panel.at.y, left: panel.at.x }}
        onClose={onClose}
        // A popup outside the page's landmarks, named by its heading.
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-labelledby': headingId,
            sx: { p: 2, width: 280 },
          },
        }}
      >
        <Stack spacing={2}>
          <Typography id={headingId} variant="subtitle2">
            {panel.heading}
          </Typography>
          <Box>
            <Typography variant="body2">{panel.offset}</Typography>
            <Typography variant="body2">{panel.direction}</Typography>
          </Box>
          <TextField
            label="Note"
            size="small"
            value={panel.note}
            onChange={(event) => onNoteChange(event.target.value)}
            slotProps={{ htmlInput: { maxLength: noteMaxLength } }}
          />
          <Box>
            <Button color="error" onClick={onRemove}>
              Remove
            </Button>
          </Box>
        </Stack>
      </Popover>
    )
  )
}

export default UnsurveyedLinePanel
