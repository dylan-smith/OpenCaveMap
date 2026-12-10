import Box from '@mui/material/Box'
import SegmentMap from './SegmentMap'
import type { SegmentReadings } from './stationPositions'

// A small segment map for a row in a list, with no label, so hidden from assistive technology: drawn large and shown
// small, so its dots and lines are fine.
function SegmentThumbnail({ readings }: { readings: SegmentReadings }) {
  return (
    <Box sx={{ width: 96, flexShrink: 0 }}>
      <SegmentMap readings={readings} width={240} height={160} />
    </Box>
  )
}

export default SegmentThumbnail
