import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import type { UnitSystem } from '../projects/api'
import DenseReadings from '../segments/entry/DenseReadings'
import type { DenseRowFocus } from '../segments/entry/DenseReadings'
import { segmentTitle } from '../segments/list/segmentList'
import type { ProjectMapSegment } from './api'
import { listedSegment } from './listedSegment'

// The project map's column below its heading: the selector, which lists every segment and holds the selected one, and
// that segment's readings, listed as map mode lists them but only to be read, and scrolling on their own. Each segment's
// list starts at its top. rowFocus ties its rows to the drawing (see useMapFocus), and onRowClick is given the key of a
// row clicked, or pressed from the keyboard.
function SelectedSegment({
  segments,
  selected,
  unitSystem,
  rowFocus,
  onSelect,
  onRowClick,
}: {
  segments: ProjectMapSegment[]
  selected: ProjectMapSegment
  unitSystem: UnitSystem
  rowFocus: DenseRowFocus
  onSelect: (segmentId: number) => void
  onRowClick: (rowKey: string) => void
}) {
  return (
    <>
      <TextField
        select
        fullWidth
        size="small"
        label="Segment"
        value={selected.id}
        onChange={(event) => onSelect(Number(event.target.value))}
        // A popup outside the page's landmarks, named like its field, as the shot menu's is.
        slotProps={{
          select: {
            MenuProps: {
              slotProps: {
                paper: { role: 'dialog', 'aria-label': 'Segment' },
              },
            },
          },
        }}
        // Room for the label, which sits on the field's top edge.
        sx={{ mt: 1, mb: 1 }}
      >
        {segments.map((segment) => (
          <MenuItem
            key={segment.id}
            value={segment.id}
            // A long name wraps rather than running past the menu's edge.
            sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
          >
            {segmentTitle(segment)}
          </MenuItem>
        ))}
      </TextField>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <DenseReadings
          key={selected.id}
          segment={listedSegment(selected, unitSystem)}
          rowFocus={rowFocus}
          onRowClick={onRowClick}
        />
      </Box>
    </>
  )
}

export default SelectedSegment
