import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import SegmentMap from '../map/SegmentMap'
import type { SegmentMapTarget } from '../map/pointerTarget'
import type { SegmentMapHighlight } from '../map/SegmentMap'
import { activateOnKey } from './activateOnKey'
import { controlBox } from './controlBox'
import { draftLineMarkers } from './lineMarkerDraft'
import { draftReadings } from './segmentDraft'
import type { Draft } from './segmentDraft'
import { draftUnsurveyedLines } from './unsurveyedLineDraft'

// Edit mode: the form, given as children, with the small segment map, which draws the shots' line markers. The segment
// map is above the readings on a narrow screen, no wider than it is beside them, and beside them on a wide one, where
// it stays in view as they scroll.
// onEnlarge, null on a narrow screen, makes the small segment map a control that switches to map mode. onHover,
// onHoverEnd and tooltip are the segment map's (see SegmentMap). The segment map and the form are named for the
// switch to map mode, which moves each to its place there (see switchWithTransition).
function EditMode({
  draft,
  highlight,
  onHover,
  onHoverEnd,
  tooltip,
  onEnlarge,
  children,
}: {
  draft: Draft
  highlight: SegmentMapHighlight | undefined
  onHover: (target: SegmentMapTarget) => void
  onHoverEnd: () => void
  tooltip: string | undefined
  onEnlarge: (() => void) | null
  children: ReactNode
}) {
  // Enlarging takes the small segment map away from under the pointer, which can't report leaving it then.
  const enlarge =
    onEnlarge &&
    (() => {
      onHoverEnd()
      onEnlarge()
    })
  // As a control, the segment map's border is the control's, which changes under the pointer and with focus.
  const map = (
    <SegmentMap
      readings={draftReadings(draft)}
      lineMarkers={draftLineMarkers(draft)}
      unsurveyedLines={draftUnsurveyedLines(draft)}
      label={`Segment map of segment ${draft.number}`}
      highlight={highlight}
      onHover={onHover}
      onHoverEnd={onHoverEnd}
      tooltip={tooltip}
      bordered={onEnlarge === null}
    />
  )
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          lg: 'minmax(0, 1fr) 320px',
        },
        alignItems: 'start',
        gap: 3,
      }}
    >
      <Box
        sx={{
          gridColumn: { lg: 2 },
          gridRow: { lg: 1 },
          maxWidth: { xs: 320, lg: 'none' },
          position: { lg: 'sticky' },
          top: { lg: 16 },
        }}
      >
        {enlarge === null ? (
          map
        ) : (
          <>
            <Box
              role="button"
              aria-label="Enlarge segment map"
              tabIndex={0}
              onClick={enlarge}
              onKeyDown={activateOnKey(enlarge)}
              sx={{ ...controlBox, viewTransitionName: 'segment-map' }}
            >
              {map}
            </Box>
            {/* Outside the control, whose name is the one its text must be part of. */}
            <Typography
              variant="caption"
              color="text.secondary"
              component="p"
              sx={{ mt: 0.5 }}
            >
              Click to enlarge
            </Typography>
          </>
        )}
      </Box>
      <Box sx={{ viewTransitionName: 'segment-readings' }}>{children}</Box>
    </Box>
  )
}

export default EditMode
