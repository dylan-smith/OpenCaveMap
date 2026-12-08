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
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { RecordingSummary } from './api'
import { recordingCells } from './recordingList'
import { useRecordingImport } from './recordingImport'
import { canTick } from './recordingSelection'

// The list of a file's recordings, one row each with a checkbox, and the Import button that makes each ticked one a
// segment.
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
    ticked,
    rowMessages,
    messages,
    canImport,
    importing,
    notFound,
    toggle,
    selectAll,
    selectNone,
    importTicked,
  } = useRecordingImport(projectId, file, recordings)
  const id = useId()

  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <Stack direction="row" spacing={1}>
        <Button onClick={selectAll}>Select all</Button>
        <Button onClick={selectNone}>Select none</Button>
      </Stack>

      <TableContainer>
        <Table size="small" aria-label="Recordings">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">Import</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Shots</TableCell>
              <TableCell align="right">Length</TableCell>
              <TableCell align="right">Max depth</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {recordings.map((recording) => {
              const cells = recordingCells(recording)
              const tickable = canTick(recording)
              const errors = rowMessages[recording.position] ?? []
              const dateId = `${id}-date-${recording.position}`
              const errorsId = `${id}-errors-${recording.position}`
              const markId = `${id}-mark-${recording.position}`
              const describedBy = [
                tickable ? null : dateId,
                cells.mark === null ? null : markId,
                errors.length > 0 ? errorsId : null,
              ]
                .filter((part) => part !== null)
                .join(' ')
              return (
                <TableRow key={recording.position}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={ticked.has(recording.position)}
                      disabled={!tickable}
                      onChange={() => toggle(recording.position)}
                      slotProps={{
                        input: {
                          'aria-label': `Import ${recording.name}`,
                          'aria-describedby': describedBy || undefined,
                        },
                      }}
                    />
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
                  <TableCell
                    id={dateId}
                    sx={{
                      whiteSpace: 'nowrap',
                      color: tickable ? undefined : 'text.secondary',
                    }}
                  >
                    {cells.date}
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

      {notFound && (
        <Alert severity="error">
          That project doesn't exist. It may have been deleted.
        </Alert>
      )}
      {messages.length > 0 && (
        <Alert severity="error">
          {messages.map((message) => (
            <Typography key={message} variant="body2">
              {message}
            </Typography>
          ))}
        </Alert>
      )}

      <Stack direction="row">
        <Button
          variant="contained"
          disabled={!canImport}
          loading={importing}
          onClick={() => void importTicked()}
        >
          Import
        </Button>
      </Stack>
    </Stack>
  )
}

export default RecordingImportForm
