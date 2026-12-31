import TextField from '@mui/material/TextField'
import { itemNoteMaxLength } from './itemNote'

// The note in a line marker's or an unsurveyed line's panel, reported as it is typed. It takes no more than the API
// does, so a long note can't be typed only to be refused.
function ItemNoteField({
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
      slotProps={{ htmlInput: { maxLength: itemNoteMaxLength } }}
    />
  )
}

export default ItemNoteField
