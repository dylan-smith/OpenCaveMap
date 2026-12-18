import Box from '@mui/material/Box'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import MapItemPanel from './MapItemPanel'
import type { UnsurveyedLinePanelContents } from './unsurveyedLinePanelState'

// An unsurveyed line's panel, open at the line on the segment map (see MapItemPanel): headed with the shot it is off,
// then how far it is off the surveyed line and which way it heads, as text that can't be typed, and its note, reported
// as it is typed.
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
  return (
    panel && (
      <MapItemPanel
        heading={panel.heading}
        at={panel.at}
        onRemove={onRemove}
        onClose={onClose}
      >
        <Box>
          <Typography variant="body2">{panel.offset}</Typography>
          <Typography variant="body2">{panel.direction}</Typography>
        </Box>
        <TextField
          label="Note"
          size="small"
          value={panel.note}
          onChange={(event) => onNoteChange(event.target.value)}
        />
      </MapItemPanel>
    )
  )
}

export default UnsurveyedLinePanel
