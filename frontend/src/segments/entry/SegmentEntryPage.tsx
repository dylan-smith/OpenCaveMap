import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link, useNavigate, useParams } from 'react-router'
import { describeFetchError } from '../../api/errors'
import {
  createSegment,
  deleteSegment,
  getSegment,
  getNewSegment,
  replaceSegment,
  SegmentRejectedError,
} from '../api'
import { trackEvent, trackException } from '../../telemetry'
import LeaveDialog from '../unsaved/LeaveDialog'
import { useLeaveWarning } from '../unsaved/leaveWarning'
import NotFoundPage from '../../NotFoundPage'
import { parseId } from '../../parseId'
import {
  comparisonText,
  placeMessages,
  toDraft,
  toRequest,
  unreadableReadings,
} from './segmentDraft'
import { useSegmentEditing } from './segmentEditing'
import SegmentForm from './SegmentForm'

// Enters a new segment when segmentId is null, and otherwise corrects that saved segment. This loads, saves and
// deletes the segment. The changes made in between are useSegmentEditing's, and the fields are SegmentForm's.
function SegmentEntry({
  projectId,
  segmentId,
}: {
  projectId: number
  segmentId: number | null
}) {
  const navigate = useNavigate()
  const editing = useSegmentEditing()
  const { draft, open, showMessages, refuseUntilReviewed } = editing
  // The entries as the screen opened with them, to tell whether there are unsaved changes.
  const [openedEntries, setOpenedEntries] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    // Ignore a response that arrives after the user has left the page.
    let current = true

    async function load() {
      try {
        const segment =
          segmentId === null
            ? await getNewSegment(projectId)
            : await getSegment(projectId, segmentId)
        if (!current) {
          return
        }
        if (segment === null) {
          setNotFound(true)
        } else {
          const opened = toDraft(segment)
          open(opened)
          setOpenedEntries(comparisonText(opened))
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, {
          operation: segmentId === null ? 'loadNewSegment' : 'loadSegment',
        })
        setLoadError(describeFetchError(error, 'Unable to load the segment.'))
      } finally {
        if (current) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      current = false
    }
  }, [projectId, segmentId, open])

  // Changing an entry and changing it back counts as no change.
  const changed = draft !== null && comparisonText(draft) !== openedEntries
  const leaveWarning = useLeaveWarning(changed)

  if (notFound) {
    return (
      <NotFoundPage
        message={
          segmentId === null
            ? "That project doesn't exist. It may have been deleted."
            : "That segment doesn't exist. It may have been deleted."
        }
      />
    )
  }

  async function handleSave() {
    if (draft === null) {
      return
    }

    // Whether a flagged shot is right is known only to this editing session, so the screen checks this, not the API.
    if (draft.shots.some((shot) => shot.review)) {
      refuseUntilReviewed()
      return
    }

    // A reading that isn't a number can't be sent, so it gets its message here instead of from the API.
    const unreadable = unreadableReadings(draft)
    if (unreadable !== null) {
      setSaveError('')
      showMessages(unreadable)
      return
    }

    const sent = draft
    setSaving(true)
    setSaveError('')
    showMessages(null)

    try {
      if (segmentId === null) {
        await createSegment(projectId, toRequest(sent))
        trackEvent('SegmentCreated')
      } else {
        await replaceSegment(projectId, segmentId, toRequest(sent))
        trackEvent('SegmentUpdated')
      }
      leaveWarning.allowLeaving()
      void navigate(`/projects/${projectId}`)
    } catch (error) {
      // A rejected segment is the user's to fix, not a failure to report.
      if (error instanceof SegmentRejectedError) {
        showMessages(placeMessages(sent, error.errors))
      } else {
        trackException(error, { operation: 'saveSegment' })
        setSaveError(describeFetchError(error, 'Unable to save segment.'))
      }
      setSaving(false)
    }
  }

  // Acts straight away, like deleting a project. Only a saved segment can be deleted.
  async function handleDelete(id: number) {
    setDeleting(true)
    setDeleteError('')

    try {
      await deleteSegment(projectId, id)
      trackEvent('SegmentDeleted')
      leaveWarning.allowLeaving()
      void navigate(`/projects/${projectId}`)
    } catch (error) {
      trackException(error, { operation: 'deleteSegment' })
      setDeleteError(describeFetchError(error, 'Unable to delete segment.'))
      setDeleting(false)
    }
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
            <SegmentForm
              draft={draft}
              editing={editing}
              saving={saving}
              deleting={deleting}
              saveError={saveError}
              deleteError={deleteError}
              onSave={() => void handleSave()}
              onDelete={
                segmentId === null ? null : () => void handleDelete(segmentId)
              }
            />
          </Paper>
        )
      )}
      <LeaveDialog {...leaveWarning.dialog} />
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
