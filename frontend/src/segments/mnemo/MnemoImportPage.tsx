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
import { Link, Navigate, useLocation, useParams } from 'react-router'
import NotFoundPage from '../../NotFoundPage'
import { parseId } from '../../parseId'
import { projectNotFoundMessage } from '../../projects/projectNotFound'
import MnemoFileButton from './MnemoFileButton'
import { pickedFile } from './mnemoFile'
import { recordingCells, useRecordingList } from './recordingList'

// Lists the recordings in the Mnemo file the user picked, one row each, in the order they were recorded.
function MnemoImport({ projectId, file }: { projectId: number; file: File }) {
  const { recordings, notFound, reading, errorMessage } = useRecordingList(
    projectId,
    file,
  )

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

        {errorMessage && (
          <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
            <Alert severity="error" sx={{ alignSelf: 'stretch' }}>
              {errorMessage}
            </Alert>
            <MnemoFileButton projectId={projectId} replace variant="contained">
              Choose another file
            </MnemoFileButton>
          </Stack>
        )}

        {reading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress aria-label="Reading the file" />
          </Box>
        )}

        {recordings &&
          (recordings.length === 0 ? (
            <Typography color="text.secondary">
              This file holds no recordings.
            </Typography>
          ) : (
            <TableContainer>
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

// At /projects/:id/segments/import, opened by a project's Import from Mnemo button with the file the user picked.
// Opened without one, as from a bookmark, it returns to the project, where the button is.
function MnemoImportPage() {
  const projectId = parseId(useParams().id)
  const location = useLocation()
  if (projectId === null) {
    return <NotFoundPage />
  }
  const file = pickedFile(location.state)
  if (file === null) {
    return <Navigate to={`/projects/${projectId}`} replace />
  }
  // Keyed by the visit so each file picked starts the screen with fresh state.
  return <MnemoImport key={location.key} projectId={projectId} file={file} />
}

export default MnemoImportPage
