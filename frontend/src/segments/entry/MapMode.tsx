import Box from '@mui/material/Box'
import SegmentMap from '../map/SegmentMap'
import DenseReadings from './DenseReadings'
import { draftReadings } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Map mode: the dense list in a column on the left, which scrolls on its own, and the segment map filling the rest of
// the width and about the height of the window. A click on the segment map does nothing.
function MapMode({
  draft,
  onEdit,
}: {
  draft: Draft
  onEdit: (field: string | null) => void
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        // As wide as the dense list's columns, its padding and border need (see DenseReadings).
        gridTemplateColumns: '300px minmax(0, 1fr)',
        gridTemplateRows: 'minmax(0, 1fr)',
        gap: 3,
        // The window less what is above and below: the header (68px), the page's top padding (32px), the link back
        // (37px) and the gap under it (16px), the section's padding (24px) and the heading with its margin (48px), then
        // the section's padding (24px) and the page's bottom padding (32px).
        height: 'calc(100vh - 281px)',
        minHeight: 400,
      }}
    >
      <Box sx={{ minHeight: 0 }}>
        <DenseReadings draft={draft} onEdit={onEdit} />
      </Box>
      <SegmentMap
        readings={draftReadings(draft)}
        label={`Segment map of segment ${draft.number}`}
        fill
      />
    </Box>
  )
}

export default MapMode
