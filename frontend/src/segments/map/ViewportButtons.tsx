import FitScreen from '@mui/icons-material/FitScreen'
import ZoomIn from '@mui/icons-material/ZoomIn'
import ZoomOut from '@mui/icons-material/ZoomOut'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import type { ReactNode } from 'react'
import type { ViewportButton, ViewportControls } from './segmentViewport'

function ViewButton({
  name,
  icon,
  button,
}: {
  name: string
  icon: ReactNode
  button: ViewportButton
}) {
  return (
    <Tooltip title={name} placement="left">
      <IconButton
        aria-label={name}
        size="small"
        disabled={!button.enabled}
        onClick={button.press}
        // A disabled button still takes the pointer, so its tooltip shows.
        sx={{ '&.Mui-disabled': { pointerEvents: 'auto' } }}
      >
        {icon}
      </IconButton>
    </Tooltip>
  )
}

// The segment map's "Zoom in", "Zoom out" and "Fit to view" buttons, stacked in its bottom-right corner over the
// drawing. Each is disabled where it would do nothing.
function ViewportButtons({ controls }: { controls: ViewportControls }) {
  return (
    <Box
      sx={{
        position: 'absolute',
        right: 8,
        bottom: 8,
        display: 'flex',
        flexDirection: 'column',
        lineHeight: 'normal',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <ViewButton name="Zoom in" icon={<ZoomIn />} button={controls.zoomIn} />
      <ViewButton
        name="Zoom out"
        icon={<ZoomOut />}
        button={controls.zoomOut}
      />
      <ViewButton
        name="Fit to view"
        icon={<FitScreen />}
        button={controls.fit}
      />
    </Box>
  )
}

export default ViewportButtons
