import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useId, useRef } from 'react'
import { projectNotFoundMessage } from '../../projects/projectNotFound'
import SegmentThumbnail from '../map/SegmentThumbnail'
import type { RecordingSummary } from './api'
import { recordingCells, recordingRowIds } from './recordingRow'
import {
  datePositionAttribute,
  incompleteDatePositions,
} from './recordingDates'
import { useRecordingImport } from './recordingImport'

// The list of a file's recordings, one row each with a checkbox and an editable date, and the Import buttons above and
// below it that make each ticked one a segment.
function RecordingImportForm({
  projectId,
  file,
  recordings,
}: {
  projectId: number
  file: File
  recordings: RecordingSummary[]
}) {
  const {
    rows,
    ticked,
    rowMessages,
    messages,
    canImport,
    importing,
    notFound,
    toggle,
    changeDate,
    selectAll,
    selectNone,
    importTicked,
  } = useRecordingImport(projectId, file, recordings)
  const id = useId()
  // The list, whose date fields are asked whether they hold a partly typed date.
  const list = useRef<HTMLDivElement>(null)
  // Shown above the list and below it, so a long list needn't be scrolled to its end.
  const importButton = (
    <Button
      variant="contained"
      disabled={!canImport}
      loading={importing}
      onClick={() => void importTicked(incompleteDatePositions(list.current))}
    >
      Import
    </Button>
  )

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1}>
        <Button onClick={selectAll}>Select all</Button>
        <Button onClick={selectNone}>Select none</Button>
        <Stack direction="row" sx={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          {importButton}
        </Stack>
      </Stack>

      <TableContainer ref={list}>
        <Table size="small" aria-label="Recordings">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">Import</TableCell>
              <TableCell>Map</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Shots</TableCell>
              <TableCell align="right">Length</TableCell>
              <TableCell align="right">Max depth</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((recording) => {
              const cells = recordingCells(recording)
              const errors = rowMessages[recording.position] ?? []
              const { dateId, errorsId, markId, describedBy } = recordingRowIds(
                id,
                recording,
                errors.length > 0,
              )
              return (
                <TableRow key={recording.position}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={ticked.has(recording.position)}
                      onChange={() => toggle(recording.position)}
                      slotProps={{
                        input: {
                          'aria-label': `Import ${recording.name}`,
                          'aria-describedby': describedBy,
                        },
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <SegmentThumbnail readings={recording.readings} />
                  </TableCell>
                  <TableCell>
                    {recording.name}
                    {cells.mark !== null && (
                      <Chip
                        id={markId}
                        label={cells.mark}
                        size="small"
                        sx={{ ml: 1 }}
                      />
                    )}
                    {errors.length > 0 && (
                      <Typography
                        id={errorsId}
                        variant="body2"
                        color="error"
                        component="span"
                        sx={{ display: 'block' }}
                      >
                        {errors.join(' ')}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <TextField
                      id={dateId}
                      variant="standard"
                      size="small"
                      type="date"
                      value={recording.date ?? ''}
                      onChange={(event) =>
                        changeDate(recording.position, event.target.value)
                      }
                      slotProps={{
                        htmlInput: {
                          'aria-label': `Survey date of ${recording.name}`,
                          [datePositionAttribute]: recording.position,
                          // The last date the API can read, which also keeps the year to four digits.
                          max: '9999-12-31',
                        },
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">{cells.shots}</TableCell>
                  <TableCell align="right">{cells.length}</TableCell>
                  <TableCell align="right">{cells.maxDepth}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {notFound && <Alert severity="error">{projectNotFoundMessage}</Alert>}
      {messages.length > 0 && (
        <Alert severity="error">
          {messages.map((message) => (
            <Typography key={message} variant="body2">
              {message}
            </Typography>
          ))}
        </Alert>
      )}

      <Stack direction="row">{importButton}</Stack>
    </Stack>
  )
}

export default RecordingImportForm
