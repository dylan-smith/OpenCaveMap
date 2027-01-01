import TextField from '@mui/material/TextField'
import { mapItemNoteMaxLength } from './mapItemNote'

// The note in a line marker's or an unsurveyed line's panel, reported as it is typed. It takes no more than the API
// does, so a long note can't be typed only to be refused.
function MapItemNoteField({
  note,
  onChange,
}: {
  note: string
  onChange: (note: string) => void
}) {
  return (
    <TextField
      label="Note"
      size="small"
      value={note}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{ htmlInput: { maxLength: mapItemNoteMaxLength } }}
    />
  )
}

export default MapItemNoteField
