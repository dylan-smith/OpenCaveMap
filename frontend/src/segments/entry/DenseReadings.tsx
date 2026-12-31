import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { denseRows, readingTitle, segmentLine } from './denseRows'
import type { Draft } from './segmentDraft'
import { activateOnKey } from './activateOnKey'
import { controlBox } from './controlBox'
import { editOnClick } from './denseClick'
import { useScrollToRow } from './denseScroll'
import type { RowFocus } from './rowFocus'
import { tableRowBarSpace, tableRowHighlight } from './rowHighlight'
import RowMarker from './RowMarker'
import InfoIcon from './InfoIcon'
import { visuallyHidden } from './visuallyHidden'

// Text that is cut to fit its line shows in full under the pointer.
const cutToFit = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const

const headings = ['Station or shot', 'Depth or distance', 'Azimuth', 'Info']
const readingColumns = [0, 1]
// Each column is sized to its content, with the cells' padding, as no heading is shown. The first holds a shot's
// mark, its indent and "12.345". Each reading's holds "123.45 m", wider than "405.02 ft" and "359.99°", with room to
// spare between the columns. The info icon has what is left, even beside a vertical scroll bar, and map mode's
// column for the list is as wide as these need (see MapMode). A longer reading is cut to fit, and shows in full under
// the pointer. The first also has room for a highlighted row's bar, which each reading's gives half of.
const markWidth = 78 + tableRowBarSpace
const readingWidth = 78 - tableRowBarSpace / readingColumns.length

// Map mode's readings: a read-only line with the survey date, name and segment note, then a table with a line for each
// station and shot. The whole list is one control that switches to edit mode, and scrolls on its own. A click on a
// station's or shot's line lands on its field in the form, and anything else on the list at the top (see editOnClick).
// Its rows are highlighted, and report hover, as the form's are (see useRowFocus).
function DenseReadings({
  draft,
  rowFocus,
  onEdit,
}: {
  draft: Draft
  rowFocus: RowFocus
  // Given the field to land on, or null for the top.
  onEdit: (field: string | null) => void
}) {
  const line = segmentLine(draft)
  const listRef = useScrollToRow<HTMLDivElement>(rowFocus.mapHoveredRow)
  return (
    <Box
      ref={listRef}
      role="group"
      aria-label="Edit readings"
      tabIndex={0}
      onClick={editOnClick(onEdit)}
      onKeyDown={activateOnKey(() => onEdit(null))}
      sx={{
        height: '100%',
        // Its padding and border are inside that height, whatever the column it is in sizes by (see MapMode), so it
        // ends where its place does and stays clear of the buttons below it.
        boxSizing: 'border-box',
        overflowY: 'auto',
        // Never scrolls sideways, whatever is in it.
        overflowX: 'hidden',
        // Holds the hidden header text, which is positioned, so it scrolls and is clipped with the list rather than
        // stretching the page.
        position: 'relative',
        ...controlBox,
        p: 1,
      }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        component="p"
        sx={{ mb: 0.5 }}
      >
        Click to edit
      </Typography>
      {/* The date and name are cut to fit, so the segment note's icon after them always shows. The line holds the
          note's hidden text, which is positioned, and would otherwise be placed past the list's right edge. */}
      <Typography
        variant="body2"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          mb: 1,
          position: 'relative',
        }}
      >
        <Box component="span" title={line.text} sx={cutToFit}>
          {line.text}
        </Box>
        {line.note && <InfoIcon text={line.note} name="Segment note" />}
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
          '& thead th': { height: 0, p: 0, border: 0 },
          // Room for a highlighted row's bar, on each line's header cell.
          '& tbody th': { pl: `${tableRowBarSpace}px` },
        }}
      >
        <colgroup>
          <col style={{ width: markWidth }} />
          <col style={{ width: readingWidth }} />
          <col style={{ width: readingWidth }} />
          <col />
        </colgroup>
        <TableHead>
          {/* Hidden from sight, since each line's mark and where its readings sit say what they are, and kept for
              screen readers, which read each cell with its column's heading. */}
          <TableRow>
            {headings.map((heading) => (
              <TableCell key={heading}>
                <Box component="span" sx={visuallyHidden}>
                  {heading}
                </Box>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {denseRows(draft).map((row) => (
            <TableRow
              key={row.key}
              data-testid="segment-row"
              data-row-key={row.key}
              data-lands-on={row.landsOn}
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
              {/* A station's depth, or a shot's distance and azimuth, under each other. A station's second cell is
                  empty. */}
              {readingColumns.map((column) => {
                const reading = row.readings.at(column)
                return (
                  <TableCell
                    key={column}
                    align="right"
                    title={readingTitle(reading)}
                  >
                    {reading?.text}
                  </TableCell>
                )
              })}
              <TableCell>{row.info && <InfoIcon text={row.info} />}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

export default DenseReadings
