import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { denseRows, readingTitle, segmentLine } from './denseRows'
import type { ListedSegment } from './denseRows'
import { rowOnClick } from './denseClick'
import { denseMode } from './denseMode'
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
// column for the list is as wide as these need (see MapLayout). A longer reading is cut to fit, and shows in full under
// the pointer. The first also has room for a highlighted row's bar, which each reading's gives half of.
const markWidth = 78 + tableRowBarSpace
const readingWidth = 78 - tableRowBarSpace / readingColumns.length

// What ties the list's rows to a map beside it (see useRowFocus).
export type DenseRowFocus = Pick<
  RowFocus,
  'highlightedRow' | 'mapHoveredRow' | 'rowHovered' | 'hoverEnded'
>

// What a click on a row does, given its key, and the name of the row's button, given the row's label.
type DenseRowAction = {
  act: (rowKey: string) => void
  buttonName: (label: string) => string
}

// What a click on the list does: onEdit makes the whole list one control, so its rows then have no action of their own.
type DenseClicks =
  // Given the field to land on, or null for the top.
  | { onEdit: (field: string | null) => void; rowAction?: never }
  | { onEdit?: never; rowAction?: DenseRowAction }

// A segment's readings, as map mode and the project map list them: a read-only line with the survey date, name and
// segment note, then a table with a line for each station and shot. The list scrolls on its own.
// With onEdit, as in map mode, the whole list is one control that switches to edit mode: a click on a station's or
// shot's line lands on its field in the form, and anything else on the list at the top (see editOnClick). Without it,
// as on the project map, the list is only read, and is a Tab stop so the keyboard can scroll it (see denseMode).
// With rowAction, as on the project map, a click on a row does it, and each row has a button for the keyboard and
// screen readers that does the same, hidden from sight, with the row outlined while the button has the keyboard's focus.
// With rowFocus, its rows are highlighted, and report hover, as the form's are (see useRowFocus).
function DenseReadings({
  segment,
  rowFocus,
  onEdit,
  rowAction,
}: DenseClicks & {
  segment: ListedSegment
  rowFocus?: DenseRowFocus
}) {
  const line = segmentLine(segment)
  const mode = denseMode(segment.number, onEdit)
  const listRef = useScrollToRow<HTMLDivElement>(
    rowFocus?.mapHoveredRow ?? null,
  )
  return (
    <Box
      ref={listRef}
      role="group"
      tabIndex={0}
      {...mode.box}
      sx={{
        height: '100%',
        // Its padding and border are inside that height, whatever the column it is in sizes by (see MapLayout), so it
        // ends where its place does and stays clear of the buttons below it.
        boxSizing: 'border-box',
        overflowY: 'auto',
        // Never scrolls sideways, whatever is in it.
        overflowX: 'hidden',
        // Holds the hidden header text, which is positioned, so it scrolls and is clipped with the list rather than
        // stretching the page.
        position: 'relative',
        ...mode.boxSx,
        p: 1,
      }}
    >
      {mode.caption && (
        <Typography
          variant="caption"
          color="text.secondary"
          component="p"
          sx={{ mb: 0.5 }}
        >
          {mode.caption}
        </Typography>
      )}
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
          ...(rowAction && {
            '& tbody tr': { cursor: 'pointer' },
            '& tbody tr:has(button:focus-visible)': {
              outline: '2px solid',
              outlineColor: (theme) => theme.palette.secondary.main,
              outlineOffset: '-2px',
            },
          }),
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
          {denseRows(segment).map((row) => (
            <TableRow
              key={row.key}
              data-testid="segment-row"
              data-row-key={row.key}
              data-lands-on={mode.landsOn(row)}
              {...tableRowHighlight(rowFocus?.highlightedRow === row.key)}
              onPointerEnter={(event) =>
                rowFocus?.rowHovered(row.key, event.pointerType)
              }
              onPointerLeave={rowFocus?.hoverEnded}
              onClick={rowAction && rowOnClick(() => rowAction.act(row.key))}
            >
              {/* Named by the full label alone, without its button's name, and showing a mark for its kind with the
                  bare number. */}
              <TableCell component="th" scope="row" aria-label={row.label}>
                <Box component="span" sx={visuallyHidden}>
                  {row.label}
                </Box>
                <RowMarker kind={row.kind} number={row.number} />
                {/* Its click is the row's, which it bubbles up to. */}
                {rowAction && (
                  <Box
                    component="button"
                    type="button"
                    aria-label={rowAction.buttonName(row.label)}
                    sx={visuallyHidden}
                  />
                )}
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
