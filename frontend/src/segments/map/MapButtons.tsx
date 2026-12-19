import AltRoute from '@mui/icons-material/AltRoute'
import FitScreen from '@mui/icons-material/FitScreen'
import ZoomIn from '@mui/icons-material/ZoomIn'
import ZoomOut from '@mui/icons-material/ZoomOut'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import type { ReactNode } from 'react'
import type { ViewportButton, ViewportControls } from './segmentViewport'
import { addUnsurveyedLine } from './unsurveyedLinePlacing'
import type { PlacingButton } from './unsurveyedLinePlacing'

function ViewButton({
  name,
  icon,
  button,
  pressed,
}: {
  name: string
  icon: ReactNode
  button: ViewportButton
  pressed?: boolean
}) {
  return (
    <Tooltip title={name} placement="left">
      <IconButton
        aria-label={name}
        aria-pressed={pressed}
        size="small"
        disabled={!button.enabled}
        onClick={button.press}
        color={pressed ? 'secondary' : 'default'}
        // A disabled button still takes the pointer, so its tooltip shows.
        sx={{ '&.Mui-disabled': { pointerEvents: 'auto' } }}
      >
        {icon}
      </IconButton>
    </Tooltip>
  )
}

// The segment map's buttons, stacked in its bottom-right corner over the drawing: "Zoom in", "Zoom out" and "Fit to
// view", each disabled where it would do nothing, and with placing, the "Add unsurveyed line" button above them,
// pressed while placing is under way (see useUnsurveyedLinePlacing).
function MapButtons({
  controls,
  placing,
}: {
  controls: ViewportControls
  placing?: PlacingButton
}) {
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
      {placing && (
        <>
          <ViewButton
            name={addUnsurveyedLine}
            icon={<AltRoute />}
            button={placing}
            pressed={placing.pressed}
          />
          <Divider />
        </>
      )}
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

export default MapButtons
