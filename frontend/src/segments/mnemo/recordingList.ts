import { useEffect, useState } from 'react'
import { describeFetchError } from '../../api/errors'
import { trackEvent, trackException } from '../../telemetry'
import { lengthUnit, roundLength } from '../readings'
import { listRecordings } from './api'
import type { RecordingSummary } from './api'

// The recordings in the Mnemo file the user picked, read once the screen opens with it. notFound is true once the API
// says the project isn't the user's.
export function useRecordingList(projectId: number, file: File) {
  const [recordings, setRecordings] = useState<RecordingSummary[] | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [reading, setReading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    // Ignore a response that arrives after the user has left the screen.
    let current = true

    async function read() {
      try {
        const listed = await listRecordings(projectId, file)
        if (!current) {
          return
        }
        if (listed === null) {
          setNotFound(true)
        } else {
          trackEvent('MnemoFileRead', { recordings: String(listed.length) })
          setRecordings(listed)
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'readMnemoFile' })
        setErrorMessage(describeFetchError(error, 'Unable to read the file.'))
      } finally {
        if (current) {
          setReading(false)
        }
      }
    }

    void read()
    return () => {
      current = false
    }
  }, [projectId, file])

  return { recordings, notFound, reading, errorMessage }
}

// What a recording's row shows besides its name: its date, blank when the device's clock was unset, its number of
// shots, and its total length and maximum depth, rounded as the segment list rounds them.
export function recordingCells(recording: RecordingSummary) {
  const unit = lengthUnit(recording.unitSystem)
  return {
    date: recording.date ?? '',
    shots: String(recording.shotCount),
    length: `${roundLength(recording.totalLength, recording.unitSystem)} ${unit}`,
    maxDepth: `${roundLength(recording.maxDepth, recording.unitSystem)} ${unit}`,
  }
}
