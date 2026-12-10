import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link, useParams } from 'react-router'
import LeaveDialog from '../unsaved/LeaveDialog'
import NotFoundPage from '../../NotFoundPage'
import { parseId } from '../../parseId'
import { projectNotFoundMessage } from '../../projects/projectNotFound'
import SegmentMap from '../map/SegmentMap'
import { draftReadings } from './segmentDraft'
import { useSegmentEntry } from './segmentEntry'
import SegmentForm from './SegmentForm'

// Enters a new segment when segmentId is null, and otherwise corrects that saved segment (see useSegmentEntry).
function SegmentEntry({
  projectId,
  segmentId,
}: {
  projectId: number
  segmentId: number | null
}) {
  const {
    draft,
    editing,
    rowFocus,
    notFound,
    loading,
    saving,
    deleting,
    loadError,
    saveError,
    deleteError,
    leaveDialog,
    save,
    remove,
  } = useSegmentEntry(projectId, segmentId)

  if (notFound) {
    return (
      <NotFoundPage
        message={
          segmentId === null
            ? projectNotFoundMessage
            : "That segment doesn't exist. It may have been deleted."
        }
      />
    )
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Button component={Link} to={`/projects/${projectId}`}>
          ← Back to project
        </Button>
      </Box>

      {loadError && <Alert severity="error">{loadError}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress aria-label="Loading" />
        </Box>
      ) : (
        draft && (
          <Paper component="section" elevation={2} sx={{ p: 3 }}>
            <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
              Segment {draft.number}
            </Typography>
            {/* The segment map is above the readings on a narrow screen, no wider than it is beside them, and
                beside them on a wide one, where it stays in view as they scroll. */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  lg: 'minmax(0, 1fr) 320px',
                },
                alignItems: 'start',
                gap: 3,
              }}
            >
              <Box
                sx={{
                  gridColumn: { lg: 2 },
                  gridRow: { lg: 1 },
                  maxWidth: { xs: 320, lg: 'none' },
                  position: { lg: 'sticky' },
                  top: { lg: 16 },
                }}
              >
                <SegmentMap
                  readings={draftReadings(draft)}
                  label={`Segment map of segment ${draft.number}`}
                  highlight={rowFocus.highlight}
                  onHover={rowFocus.mapPointed}
                  onHoverEnd={rowFocus.pointerLeft}
                />
              </Box>
              <SegmentForm
                draft={draft}
                editing={editing}
                rowFocus={rowFocus}
                saving={saving}
                deleting={deleting}
                saveError={saveError}
                deleteError={deleteError}
                onSave={(surveyDateIncomplete) =>
                  void save(surveyDateIncomplete)
                }
                onDelete={remove && (() => void remove())}
              />
            </Box>
          </Paper>
        )
      )}
      <LeaveDialog {...leaveDialog} />
    </Stack>
  )
}

// At /projects/:id/segments/new for a new segment, and /projects/:id/segments/:segmentId for a saved one.
function SegmentEntryPage() {
  const params = useParams()
  const projectId = parseId(params.id)
  const segmentId =
    params.segmentId === undefined ? null : parseId(params.segmentId)
  if (
    projectId === null ||
    (params.segmentId !== undefined && segmentId === null)
  ) {
    return <NotFoundPage />
  }
  // Keyed by the address so moving between two entry screens starts each one with fresh state.
  return (
    <SegmentEntry
      key={`${projectId}/${segmentId ?? 'new'}`}
      projectId={projectId}
      segmentId={segmentId}
    />
  )
}

export default SegmentEntryPage
