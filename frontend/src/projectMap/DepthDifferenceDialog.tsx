import { useId, useRef } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'

// Asks before connecting two stations whose depths differ by more than 1 m, with question saying by how much, open
// while it isn't ''. "Connect anyway" makes the connection (onContinue), and Cancel or Escape backs out (onCancel).
// Focus starts on Cancel, the choice that changes nothing.
function DepthDifferenceDialog({
  question,
  onContinue,
  onCancel,
}: {
  question: string
  onContinue: () => void
  onCancel: () => void
}) {
  const id = useId()
  const cancel = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      open={question !== ''}
      onClose={onCancel}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      slotProps={{ transition: { onEnter: () => cancel.current?.focus() } }}
    >
      <DialogTitle id={`${id}-title`}>Connect these stations?</DialogTitle>
      <DialogContent>
        <DialogContentText id={`${id}-description`}>
          {question}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button ref={cancel} onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onContinue}>Connect anyway</Button>
      </DialogActions>
    </Dialog>
  )
}

export default DepthDifferenceDialog
