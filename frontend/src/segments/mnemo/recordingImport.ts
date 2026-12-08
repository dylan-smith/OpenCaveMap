import { useState } from 'react'
import { useNavigate } from 'react-router'
import { describeFetchError } from '../../api/errors'
import { trackEvent, trackException } from '../../telemetry'
import { importRecordings, ImportRejectedError } from './api'
import type { RecordingSummary } from './api'
import { importChoices, importMessages } from './importRequest'
import { datedRecordings, editDate } from './recordingDates'
import type { EditedDates } from './recordingDates'
import { selectAll, toggleTick } from './recordingSelection'

type Selection = {
  // The list the ticks, dates and messages are for.
  recordings: RecordingSummary[]
  ticked: ReadonlySet<number>
  dates: EditedDates
  // An import's messages about each row, by the recording's position, and about the import as a whole.
  rowMessages: Record<number, string[]>
  messages: string[]
}

function blankSelection(recordings: RecordingSummary[]): Selection {
  return {
    recordings,
    ticked: new Set(),
    dates: {},
    rowMessages: {},
    messages: [],
  }
}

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

  const selection =
    stored.recordings === recordings ? stored : blankSelection(recordings)
  const dated = datedRecordings(recordings, selection.dates)

  function update(change: Partial<Selection>) {
    setStored((previous) => ({
      ...(previous.recordings === recordings
        ? previous
        : blankSelection(recordings)),
      ...change,
    }))
  }

  async function importTicked() {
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
    // The recordings with their dates as edited, which the rows show.
    rows: dated,
    ticked: selection.ticked,
    rowMessages: selection.rowMessages,
    messages: selection.messages,
    canImport: !importing && importChoices(dated, selection.ticked).length > 0,
    importing,
    notFound,
    toggle: (position: number) =>
      update({ ticked: toggleTick(selection.ticked, position) }),
    changeDate: (position: number, value: string) =>
      update(editDate(selection, position, value)),
    selectAll: () => update({ ticked: selectAll(dated) }),
    selectNone: () => update({ ticked: new Set() }),
    importTicked,
  }
}
