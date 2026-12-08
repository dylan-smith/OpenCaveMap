import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useRef } from 'react'
import { Link, useParams } from 'react-router'
import NotFoundPage from '../../NotFoundPage'
import { parseId } from '../../parseId'
import { projectNotFoundMessage } from '../../projects/projectNotFound'
import { recordingCells, useRecordingList } from './recordingList'

// Picks a Mnemo file and lists the recordings it holds, one row each, in the order they were recorded.
function MnemoImport({ projectId }: { projectId: number }) {
  const { recordings, notFound, reading, errorMessage, pickFile } =
    useRecordingList(projectId)
  const fileInput = useRef<HTMLInputElement>(null)

  if (notFound) {
    return <NotFoundPage message={projectNotFoundMessage} />
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Button component={Link} to={`/projects/${projectId}`}>
          ← Back to project
        </Button>
      </Box>

      <Paper
        component="section"
        elevation={2}
        sx={{ p: 3 }}
        aria-labelledby="mnemo-heading"
      >
        <Typography
          variant="h5"
          component="h2"
          id="mnemo-heading"
          sx={{ mb: 2 }}
        >
          Import from Mnemo
        </Typography>

        {/* The browser's own file input can't be styled, so a button opens it. */}
        <input
          ref={fileInput}
          type="file"
          accept=".dmp"
          aria-label="Choose a Mnemo file"
          hidden
          onChange={(event) => {
            void pickFile(event.target.files?.[0])
            // So picking the same file again reads it again.
            event.target.value = ''
          }}
        />
        <Button
          variant="contained"
          disabled={reading}
          onClick={() => fileInput.current?.click()}
        >
          Choose a Mnemo file
        </Button>

        {errorMessage && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {errorMessage}
          </Alert>
        )}

        {reading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress aria-label="Reading the file" />
          </Box>
        )}

        {recordings &&
          (recordings.length === 0 ? (
            <Typography color="text.secondary" sx={{ mt: 2 }}>
              This file holds no recordings.
            </Typography>
          ) : (
            <TableContainer sx={{ mt: 2 }}>
              <Table size="small" aria-label="Recordings">
                <TableHead>
                  <TableRow>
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
                    return (
                      <TableRow key={recording.position}>
                        <TableCell>{recording.name}</TableCell>
                        <TableCell>{cells.date}</TableCell>
                        <TableCell align="right">{cells.shots}</TableCell>
                        <TableCell align="right">{cells.length}</TableCell>
                        <TableCell align="right">{cells.maxDepth}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          ))}
      </Paper>
    </Stack>
  )
}

// At /projects/:id/segments/import.
function MnemoImportPage() {
  const projectId = parseId(useParams().id)
  if (projectId === null) {
    return <NotFoundPage />
  }
  // Keyed by id so moving between two projects' import screens starts each one with fresh state.
  return <MnemoImport key={projectId} projectId={projectId} />
}

export default MnemoImportPage
