import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'

// "Save segment" and "Delete segment", with the error from a save or delete that failed, in both modes. Save submits
// the form it is in, so each mode puts these in a form that saves on submit. onDelete is null for a segment that isn't
// saved yet, which has nothing to delete. A button's words stay on one line, and compact makes the buttons small
// enough for both to fit side by side in map mode's narrow column.
function SegmentButtons({
  saving,
  deleting,
  saveError,
  deleteError,
  onDelete,
  compact = false,
}: {
  saving: boolean
  deleting: boolean
  saveError: string
  deleteError: string
  onDelete: (() => void) | null
  compact?: boolean
}) {
  const busy = saving || deleting
  const size = compact ? 'small' : 'medium'
  return (
    <>
      {saveError && <Alert severity="error">{saveError}</Alert>}
      {deleteError && <Alert severity="error">{deleteError}</Alert>}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ whiteSpace: 'nowrap' }}
      >
        <Button type="submit" variant="contained" size={size} disabled={busy}>
          {saving ? 'Saving…' : 'Save segment'}
        </Button>
        {/* type="button", so Enter in a field never deletes. */}
        {onDelete && (
          <Button
            type="button"
            color="error"
            variant="outlined"
            size={size}
            disabled={busy}
            onClick={onDelete}
          >
            {deleting ? 'Deleting…' : 'Delete segment'}
          </Button>
        )}
      </Stack>
    </>
  )
}

export default SegmentButtons
