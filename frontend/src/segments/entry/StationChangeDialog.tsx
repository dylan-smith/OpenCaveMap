import { useId, useRef } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import type { StationChange } from './stationChange'

// Says what inserting or removing a station will do, and asks before doing it. Focus starts on Cancel, the choice
// that changes nothing, and Escape cancels too.
function StationChangeDialog({
  change,
  open,
  onCancel,
  onConfirm,
}: {
  change: StationChange | null
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const id = useId()
  const cancel = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      // Runs each time the dialog starts to open, which includes being asked again while it fades out. A re-render
      // while it's open doesn't run it, so focus isn't taken back from the other button.
      slotProps={{ transition: { onEnter: () => cancel.current?.focus() } }}
    >
      {change && (
        <>
          <DialogTitle id={`${id}-title`}>{change.title}</DialogTitle>
          <DialogContent>
            <Stack id={`${id}-description`} spacing={1.5}>
              {change.effects.map((effect) => (
                <DialogContentText key={effect}>{effect}</DialogContentText>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button ref={cancel} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              color={change.action === 'remove' ? 'error' : 'primary'}
              onClick={onConfirm}
            >
              {change.action === 'remove' ? 'Remove station' : 'Insert station'}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  )
}

export default StationChangeDialog
