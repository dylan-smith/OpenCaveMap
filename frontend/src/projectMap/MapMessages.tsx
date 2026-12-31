import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'

// What the project map says over the top of its drawing, so the drawing never moves for it: while connecting, the
// guide's text with a "Cancel" button that ends it (onCancel), and after a change that was refused or failed, or a
// failed read of the map, its message, which onDismiss closes. Nothing otherwise.
function MapMessages({
  guideText,
  errorMessage,
  onCancel,
  onDismiss,
}: {
  guideText: string
  errorMessage: string
  onCancel: () => void
  onDismiss: () => void
}) {
  if (guideText === '' && errorMessage === '') {
    return null
  }
  return (
    <Box sx={{ position: 'absolute', top: 8, left: 8, right: 8, zIndex: 1 }}>
      {guideText !== '' && (
        <Alert
          severity="info"
          role="status"
          action={
            <Button color="inherit" size="small" onClick={onCancel}>
              Cancel
            </Button>
          }
        >
          {guideText}
        </Alert>
      )}
      {errorMessage !== '' && (
        <Alert severity="error" onClose={onDismiss}>
          {errorMessage}
        </Alert>
      )}
    </Box>
  )
}

export default MapMessages
