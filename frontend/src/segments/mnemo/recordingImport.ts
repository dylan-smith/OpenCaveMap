import { useState } from 'react'
import { useNavigate } from 'react-router'
import { describeFetchError } from '../../api/errors'
import { trackEvent, trackException } from '../../telemetry'
import {
  importRecordings,
  importRejectedMessage,
  ImportRejectedError,
} from './api'
import type { RecordingSummary } from './api'
import {
  importChoices,
  importMessages,
  incompleteDateMessages,
} from './importRequest'
import { datedRecordings, editDate } from './recordingDates'
import { newestFirst } from './recordingRow'
import {
  blankSelection,
  selectAll,
  selectionFor,
  toggleTick,
} from './recordingSelection'
import type { Selection } from './recordingSelection'

// The rows ticked in the list of a file's recordings, their dates as edited, and importing them. A new list starts
// with nothing ticked and the device's dates. On success the user is returned to the project; when the API refuses,
// its messages are kept with the ticks and dates.
export function useRecordingImport(
  projectId: number,
  file: File,
  recordings: RecordingSummary[],
) {
  const navigate = useNavigate()
  const [stored, setStored] = useState(() => blankSelection(recordings))
  const [importing, setImporting] = useState(false)
  const [notFound, setNotFound] = useState(false)

  const selection = selectionFor(stored, recordings)
  const dated = datedRecordings(recordings, selection.dates)

  function update(change: Partial<Selection>) {
    setStored((previous) => ({
      ...selectionFor(previous, recordings),
      ...change,
    }))
  }

  // incomplete holds the positions of the rows whose date field holds a partly typed date (see
  // incompleteDatePositions).
  async function importTicked(incomplete: number[]) {
    const incompleteRows = incompleteDateMessages(selection.ticked, incomplete)
    if (incompleteRows !== null) {
      update({ rowMessages: incompleteRows, messages: [importRejectedMessage] })
      return
    }

    const choices = importChoices(dated, selection.ticked)
    setImporting(true)
    update({ rowMessages: {}, messages: [] })

    try {
      if (!(await importRecordings(projectId, file, choices))) {
        setNotFound(true)
        return
      }
      trackEvent('MnemoRecordingsImported', {
        segments: String(choices.length),
      })
      void navigate(`/projects/${projectId}`)
    } catch (error) {
      trackException(error, { operation: 'importMnemoRecordings' })
      if (error instanceof ImportRejectedError) {
        const { rows, other } = importMessages(error.errors, choices)
        update({ rowMessages: rows, messages: [error.message, ...other] })
      } else {
        update({
          messages: [
            describeFetchError(error, 'Unable to import the recordings.'),
          ],
        })
      }
    } finally {
      setImporting(false)
    }
  }

  return {
    // The recordings with their dates as edited, which the rows show, newest first. They're imported in file order.
    rows: newestFirst(dated),
    ticked: selection.ticked,
    rowMessages: selection.rowMessages,
    messages: selection.messages,
    canImport: !importing && importChoices(dated, selection.ticked).length > 0,
    importing,
    notFound,
    toggle: (position: number) =>
      update({ ticked: toggleTick(selection.ticked, position) }),
    changeDate: (position: number, value: string) =>
      update({ dates: editDate(selection.dates, position, value) }),
    selectAll: () => update({ ticked: selectAll(dated) }),
    selectNone: () => update({ ticked: new Set() }),
    importTicked,
  }
}
