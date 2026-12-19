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
import EditMode from './EditMode'
import MapMode from './MapMode'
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
    popups,
    mode,
    mapShown,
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

  const backLink = (
    <Button component={Link} to={`/projects/${projectId}`}>
      ← Back to project
    </Button>
  )

  // Both modes show the same draft, so switching never saves or discards. Map mode fills the window below the app
  // header (see useFullWindow), with the link back and the heading on one line at the top of its left column.
  if (mapShown && draft) {
    return (
      <>
        <MapMode
          titleLine={
            <>
              {backLink}
              <Typography variant="h6" component="h2" noWrap>
                Segment {draft.number}
              </Typography>
            </>
          }
          draft={draft}
          rowFocus={rowFocus}
          popups={popups}
          moves={editing.mapMoves}
          onUnsurveyedLinePlaced={editing.placeUnsurveyedLine}
          saving={saving}
          deleting={deleting}
          saveError={saveError}
          deleteError={deleteError}
          onEdit={mode.edit}
          // Map mode has no survey date field to hold a partly typed date.
          onSave={() => void save(false)}
          onDelete={remove && (() => void remove())}
        />
        <LeaveDialog {...leaveDialog} />
      </>
    )
  }

  return (
    <Stack spacing={2}>
      <Box>{backLink}</Box>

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
            <EditMode
              draft={draft}
              highlight={rowFocus.highlight}
              onHover={rowFocus.mapHovered}
              onHoverEnd={rowFocus.hoverEnded}
              tooltip={rowFocus.mapTooltip}
              onEnlarge={mode.enlarge}
            >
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
            </EditMode>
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
