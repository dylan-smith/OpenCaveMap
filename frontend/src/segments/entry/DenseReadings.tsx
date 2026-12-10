import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { denseRows, segmentLine } from './denseRows'
import type { Draft } from './segmentDraft'
import { activateOnKey } from './activateOnKey'
import { useScrollToRow } from './denseScroll'
import type { RowFocus } from './rowFocus'
import { tableRowBarSpace, tableRowHighlight } from './rowHighlight'
import RowMarker from './RowMarker'

// Text that is cut to fit its line shows in full under the pointer.
const cutToFit = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const

// Hidden from sight, and still read by a screen reader.
const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

// Map mode's readings: a read-only line with the survey date, name and segment note, then a table with a line for each
// station and shot. The whole list is one control that switches to edit mode, and scrolls on its own. Its rows are
// highlighted, and report hover, as the form's are (see useRowFocus).
function DenseReadings({
  draft,
  rowFocus,
  onEdit,
}: {
  draft: Draft
  rowFocus: RowFocus
  onEdit: () => void
}) {
  const line = segmentLine(draft)
  const listRef = useScrollToRow<HTMLDivElement>(rowFocus.mapHoveredRow)
  return (
    <Box
      ref={listRef}
      role="group"
      aria-label="Edit readings"
      tabIndex={0}
      onClick={onEdit}
      onKeyDown={activateOnKey(onEdit)}
      sx={{
        height: '100%',
        overflowY: 'auto',
        // Holds the hidden header text, which is positioned, so it scrolls and is clipped with the list rather than
        // stretching the page.
        position: 'relative',
        cursor: 'pointer',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        p: 1,
        '&:hover': { borderColor: 'text.primary' },
      }}
    >
      <Typography variant="caption" color="text.secondary" component="p">
        Click to edit
      </Typography>
      <Typography variant="body2" title={line} sx={{ ...cutToFit, mb: 1 }}>
        {line}
      </Typography>
      <Table
        size="small"
        aria-label="Readings"
        sx={{
          tableLayout: 'fixed',
          // Each cell holds its own hidden text, which would otherwise be placed well below its row and lengthen
          // the list's scrolling.
          '& th, & td': {
            px: 0.5,
            py: 0.25,
            position: 'relative',
            ...cutToFit,
          },
          // Room for a highlighted row's bar.
          '& tr > th:first-of-type': { pl: `${tableRowBarSpace}px` },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 64 + tableRowBarSpace }}>
              <Box component="span" sx={visuallyHidden}>
                Station or shot
              </Box>
            </TableCell>
            <TableCell sx={{ width: 56 }}>Depth</TableCell>
            <TableCell sx={{ width: 64 }}>Distance</TableCell>
            <TableCell sx={{ width: 64 }}>Azimuth</TableCell>
            <TableCell>Note</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {denseRows(draft).map((row) => (
            <TableRow
              key={row.key}
              data-testid="segment-row"
              data-row-key={row.key}
              {...tableRowHighlight(rowFocus.highlightedRow === row.key)}
              onPointerEnter={(event) =>
                rowFocus.rowHovered(row.key, event.pointerType)
              }
              onPointerLeave={rowFocus.hoverEnded}
            >
              {/* Named by the full label, and showing a mark for its kind with the bare number. */}
              <TableCell component="th" scope="row">
                <Box component="span" sx={visuallyHidden}>
                  {row.label}
                </Box>
                <RowMarker kind={row.kind} number={row.number} />
              </TableCell>
              <TableCell>{row.depth}</TableCell>
              <TableCell>{row.distance}</TableCell>
              <TableCell>{row.azimuth}</TableCell>
              <TableCell title={row.note || undefined}>{row.note}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

export default DenseReadings
