import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { describeFetchError } from '../../api/errors'
import {
  createSegment,
  deleteSegment,
  getSegment,
  getNewSegment,
  replaceSegment,
  SegmentRejectedError,
} from '../api'
import { useFullWindow } from '../../fullWindow'
import { trackEvent, trackException } from '../../telemetry'
import { useLeaveWarning } from '../unsaved/leaveWarning'
import { useEmptySpaceMenu } from './emptySpaceMenuState'
import { mapShown, useEntryMode } from './entryMode'
import { useLineMarkerPanel } from './lineMarkerPanelState'
import { openPopupRow } from './mapPopups'
import { placeMessages, unreadableEntries } from './messages'
import { useModeChange } from './modeChange'
import { useRowFocus } from './rowFocus'
import { comparisonText, toDraft, toRequest } from './segmentDraft'
import { useSegmentEditing } from './segmentEditing'
import { useShotMenu } from './shotMenuState'
import { useStationMenu } from './stationMenuState'
import { useUnsurveyedLinePanel } from './unsurveyedLinePanelState'

// Enters a new segment when segmentId is null, and otherwise corrects that saved segment. This loads, saves and
// deletes the segment, and gives the screen the row with focus (see useRowFocus) for the segment map to highlight, its
// mode (see useEntryMode), and map mode's popups (see MapPopups), of which the line marker's panel opens on a line
// marker as soon as the shot menu adds it. The changes made in between are useSegmentEditing's, and the fields are
// SegmentForm's. remove is null for a segment that isn't saved yet, which has nothing to delete.
export function useSegmentEntry(projectId: number, segmentId: number | null) {
  const navigate = useNavigate()
  const editing = useSegmentEditing()
  const { draft, open, showMessages, refuseUntilReviewed } = editing
  const mode = useEntryMode(segmentId !== null, editing.focusOnceShown)
  const lineMarkerPanel = useLineMarkerPanel(
    draft,
    mode.mode,
    editing.updateLineMarker,
    editing.removeLineMarker,
  )
  const shotMenu = useShotMenu(
    draft,
    mode.mode,
    editing.updateShotType,
    (row, type, position, at) =>
      lineMarkerPanel.opened(editing.addLineMarker(row, type, position), at),
  )
  const stationMenu = useStationMenu(
    draft,
    mode.mode,
    editing.updateStationMark,
  )
  const unsurveyedLinePanel = useUnsurveyedLinePanel(
    draft,
    mode.mode,
    editing.changeUnsurveyedLineNote,
    editing.removeUnsurveyedLine,
  )
  const emptySpaceMenu = useEmptySpaceMenu(draft, mode.mode)
  const popups = {
    shotMenu,
    stationMenu,
    lineMarkerPanel,
    unsurveyedLinePanel,
    emptySpaceMenu,
  }
  const rowFocus = useRowFocus(draft, openPopupRow(popups))
  // A switch of mode takes away the segment map or the rows the pointer was over, before they can report it leaving, so
  // the hover would otherwise outlive them, and win over the focused row in the other mode.
  useModeChange(mode.mode, rowFocus.hoverEnded)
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

  // Map mode takes the whole window below the app header once the segment is shown in it. While loading, and with
  // nothing to show, the screen keeps the page's column.
  const showsMap = mapShown(mode.mode, loading, draft !== null)
  useFullWindow(showsMap)

  // Changing an entry and changing it back counts as no change.
  const changed = draft !== null && comparisonText(draft) !== openedEntries
  const leaveWarning = useLeaveWarning(changed)

  // surveyDateIncomplete is whether the survey date field holds a partly typed date, which only the field can tell. A
  // refused save switches to edit mode, since only edit mode shows the messages that say why.
  async function save(surveyDateIncomplete: boolean) {
    if (draft === null) {
      return
    }

    // Whether a flagged shot is right is known only to this editing session, so the screen checks this, not the API.
    if (draft.shots.some((shot) => shot.review)) {
      refuseUntilReviewed()
      mode.edit(null)
      return
    }

    // A reading that isn't a number or a partly typed date can't be sent, so it gets its message here instead of from
    // the API.
    const unreadable = unreadableEntries(draft, surveyDateIncomplete)
    if (unreadable !== null) {
      setSaveError('')
      showMessages(unreadable)
      mode.edit(null)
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
        mode.edit(null)
      } else {
        trackException(error, { operation: 'saveSegment' })
        setSaveError(describeFetchError(error, 'Unable to save segment.'))
      }
      setSaving(false)
    }
  }

  // Acts straight away, like deleting a project. Only a saved segment can be deleted.
  async function remove(id: number) {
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

  return {
    draft,
    editing,
    rowFocus,
    popups,
    mode,
    mapShown: showsMap,
    notFound,
    loading,
    saving,
    deleting,
    loadError,
    saveError,
    deleteError,
    leaveDialog: leaveWarning.dialog,
    save,
    remove: segmentId === null ? null : () => remove(segmentId),
  }
}
