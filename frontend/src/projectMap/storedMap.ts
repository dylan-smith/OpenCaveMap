import { useEffect, useRef, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { trackException } from '../telemetry'
import { getProjectMap } from './api'
import type { ProjectMap } from './api'
import {
  drawnMap,
  withChangeStored,
  withMapRead,
  writeSameItem,
} from './storedMapSteps'
import type { StoredMap } from './storedMapSteps'

const loadFailedMessage = 'Unable to load the project map.'
const readAgainFailedMessage =
  "The map couldn't be read again, so it may not show what is stored."

// A change made on the project map, saved straight away (see useStoredMap). send makes its one request, given the map as
// it is stored then, without the changes still being saved, and throws when it is refused or fails. shown is the map
// with the change made, which is drawn until the stored one is read, and leaves the map as it is for a change that is
// drawn only once it is stored. anchorId is the station that keeps its place in the drawing when the map is read again.
// stationIds are the stations it writes to, and shotIds the shots, if any: changes that write to the same one are sent in
// the order they were made, each once the one before it has ended. A failure is tracked as operation, and shown as failedMessage unless
// there is more to say of it (see describeFetchError).
export type MapChange = {
  send: (stored: ProjectMap) => Promise<unknown>
  shown: (map: ProjectMap) => ProjectMap
  anchorId: number
  stationIds?: number[]
  shotIds?: number[]
  operation: string
  failedMessage: string
}

// The project map of one project, as it is stored, with the changes being saved made to it. notFound is set when there
// is no such project among the user's. map is null until it is loaded, and anchor is what its layout keeps in place (see
// layOutGroups).
// save makes a change: map has it at once, and it is sent straight away, or once the changes it must follow have ended
// (see MapChange). When it is refused or fails, map goes back to being without it, and errorMessage says what went
// wrong. Either way the map is read again once it has ended, since a request that failed may still have been stored.
// readAgain reads the map after a change sent some other way, keeping the station with the id given in its place in the
// drawing. A read overtaken by a later one is ignored, and errorMessage says so when the latest one fails, until one
// succeeds. errorMessage otherwise stays until the next change is made or errorDismissed is called.
export function useStoredMap(projectId: number) {
  const [stored, setStored] = useState<StoredMap | null>(null)
  // What stored is by now, for a change sent after it was made, which outlives the render that made it.
  const latest = useRef<StoredMap | null>(null)
  const [saving, setSaving] = useState<MapChange[]>([])
  // The changes being saved, each with when it has ended.
  const sending = useRef<{ change: MapChange; ended: Promise<void> }[]>([])
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [changeError, setChangeError] = useState('')
  const [readError, setReadError] = useState('')
  // Counts the reads after a change, so that only the latest one's result is shown.
  const reads = useRef(0)

  function updateStored(next: (last: StoredMap) => StoredMap) {
    latest.current = latest.current && next(latest.current)
    setStored(latest.current)
  }

  async function readAgain(anchorId: number) {
    const read = ++reads.current
    try {
      const loaded = await getProjectMap(projectId)
      if (loaded === null) {
        throw new Error('The project is gone.')
      }
      if (read === reads.current) {
        updateStored((last) => withMapRead(last, loaded, anchorId))
        setReadError('')
      }
    } catch (error) {
      trackException(error, { operation: 'loadProjectMap' })
      if (read === reads.current) {
        setReadError(readAgainFailedMessage)
      }
    }
  }

  // Sends a change once those before it have ended, and ends with it stored or taken back. It never throws.
  async function send(change: MapChange, before: Promise<void>[]) {
    // Without a wait for nothing, so that a change that follows none is sent before the next one is made.
    if (before.length > 0) {
      await Promise.all(before)
    }
    try {
      if (latest.current !== null) {
        await change.send(latest.current.map)
        updateStored((last) => withChangeStored(last, change))
      }
    } catch (error) {
      trackException(error, { operation: change.operation })
      setChangeError(describeFetchError(error, change.failedMessage))
    }
    setSaving((changes) => changes.filter((other) => other !== change))
  }

  async function save(change: MapChange) {
    errorDismissed()
    setSaving((changes) => [...changes, change])
    const ended = send(
      change,
      sending.current
        .filter((other) => writeSameItem(other.change, change))
        .map((other) => other.ended),
    )
    sending.current.push({ change, ended })
    await ended
    sending.current = sending.current.filter((other) => other.change !== change)
    await readAgain(change.anchorId)
  }

  function errorDismissed() {
    setChangeError('')
    setReadError('')
  }

  useEffect(() => {
    // Ignore a response that arrives after the user has left the page.
    let current = true

    async function load() {
      try {
        const loaded = await getProjectMap(projectId)
        if (!current) {
          return
        }
        if (loaded === null) {
          setNotFound(true)
        } else {
          latest.current = { map: loaded, anchor: null }
          setStored(latest.current)
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'loadProjectMap' })
        setReadError(describeFetchError(error, loadFailedMessage))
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
  }, [projectId])

  return {
    map: stored && drawnMap(stored.map, saving),
    anchor: stored?.anchor ?? null,
    loading,
    notFound,
    errorMessage: [changeError, readError].filter(Boolean).join(' '),
    errorDismissed,
    save,
    readAgain,
  }
}
