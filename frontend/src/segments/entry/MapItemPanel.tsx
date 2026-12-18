import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Popover from '@mui/material/Popover'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ReactNode } from 'react'
import type { Point } from '../map/stationPositions'

// A panel on an item of the segment map, such as a line marker, open at a place on the page: headed with heading, which
// names it, then its children, then Remove, which reports onRemove, asking nothing. Escape or a click elsewhere closes
// it, through onClose.
function MapItemPanel({
  heading,
  at,
  onRemove,
  onClose,
  children,
}: {
  heading: string
  at: Point
  onRemove: () => void
  onClose: () => void
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <Popover
      open
      anchorReference="anchorPosition"
      anchorPosition={{ top: at.y, left: at.x }}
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
          {heading}
        </Typography>
        {children}
        <Box>
          <Button color="error" onClick={onRemove}>
            Remove
          </Button>
        </Box>
      </Stack>
    </Popover>
  )
}

export default MapItemPanel
