import { useState } from 'react'
import { describeFetchError } from '../../api/errors'
import { trackEvent, trackException } from '../../telemetry'
import { lengthUnit, roundLength } from '../readings'
import { listRecordings } from './api'
import type { RecordingSummary } from './api'

// The recordings in the Mnemo file the user picked, and the file, which an import sends again. Picking another file
// replaces them. notFound is true once the API says the project isn't the user's.
export function useRecordingList(projectId: number) {
  const [recordings, setRecordings] = useState<RecordingSummary[] | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [reading, setReading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function pickFile(picked: File | undefined) {
    if (picked === undefined) {
      return
    }

    setReading(true)
    setRecordings(null)
    setErrorMessage('')

    try {
      const listed = await listRecordings(projectId, picked)
      if (listed === null) {
        setNotFound(true)
      } else {
        trackEvent('MnemoFileRead', { recordings: String(listed.length) })
        setRecordings(listed)
        setFile(picked)
      }
    } catch (error) {
      trackException(error, { operation: 'readMnemoFile' })
      setErrorMessage(describeFetchError(error, 'Unable to read the file.'))
    } finally {
      setReading(false)
    }
  }

  return { recordings, file, notFound, reading, errorMessage, pickFile }
}

// What a recording's row shows besides its name: its date, or that it needs one when the device's clock was unset, its
// number of shots, its total length and maximum depth, rounded as the segment list rounds them, and its mark when it's
// already imported into the project.
export function recordingCells(recording: RecordingSummary) {
  const unit = lengthUnit(recording.unitSystem)
  return {
    date: recording.date ?? 'Needs a survey date',
    shots: String(recording.shotCount),
    length: `${roundLength(recording.totalLength, recording.unitSystem)} ${unit}`,
    maxDepth: `${roundLength(recording.maxDepth, recording.unitSystem)} ${unit}`,
    mark: recording.alreadyImported ? 'Already imported' : null,
  }
}
