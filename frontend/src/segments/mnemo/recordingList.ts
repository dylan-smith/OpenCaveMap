import { useState } from 'react'
import { describeFetchError } from '../../api/errors'
import { trackEvent, trackException } from '../../telemetry'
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
