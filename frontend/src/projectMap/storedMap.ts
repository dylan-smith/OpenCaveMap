import { useEffect, useRef, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { trackException } from '../telemetry'
import { getProjectMap } from './api'
import type { ProjectMap } from './api'
import { anchoredAt } from './groupLayout'
import type { LayoutAnchor } from './groupLayout'

const loadFailedMessage = 'Unable to load the project map.'

// A change made on the project map, saved straight away (see useStoredMap). send makes its one request, and throws when
// it is refused or fails. shown is the map with the change made, which is drawn until the stored one is read, and
// leaves the map as it is for a change that is drawn only once it is stored. anchorId is the station that keeps its
// place in the drawing when the map is read again. A failure is tracked as operation, and shown as failedMessage unless
// there is more to say of it (see describeFetchError).
export type MapChange = {
  send: () => Promise<unknown>
  shown: (map: ProjectMap) => ProjectMap
  anchorId: number
  operation: string
  failedMessage: string
}

// The project map of one project, as it is stored, with the changes being saved made to it. notFound is set when there
// is no such project among the user's. map is null until it is loaded, and anchor is what its layout keeps in place (see
// layOutGroups).
// save makes a change: map has it at once, it is sent straight away, and once it is stored the map is read again. When
// it is refused or fails, map goes back to what is stored, and errorMessage says what went wrong. Changes don't wait
// for each other, so one that fails takes back only itself. readAgain reads the map after a change sent some other way,
// keeping the station with the id given in its place in the drawing. A read overtaken by a later one is ignored, and
// one that fails leaves the map as it was, with errorMessage saying so. errorMessage stays until the next change is
// made or errorDismissed is called.
export function useStoredMap(projectId: number) {
  const [stored, setStored] = useState<{
    map: ProjectMap
    anchor: LayoutAnchor | null
  } | null>(null)
  const [saving, setSaving] = useState<MapChange[]>([])
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  // Counts the reads after a change, so that only the latest one's result is shown.
  const reads = useRef(0)

  async function readAgain(anchorId: number) {
    const read = ++reads.current
    try {
      const loaded = await getProjectMap(projectId)
      if (read === reads.current && loaded !== null) {
        setStored(
          (last) =>
            last && {
              map: loaded,
              anchor: anchoredAt(last.map.groups, last.anchor, anchorId),
            },
        )
      }
    } catch (error) {
      trackException(error, { operation: 'loadProjectMap' })
      if (read === reads.current) {
        setErrorMessage(describeFetchError(error, loadFailedMessage))
      }
    }
  }

  async function save(change: MapChange) {
    const ended = () =>
      setSaving((changes) => changes.filter((other) => other !== change))
    setErrorMessage('')
    setSaving((changes) => [...changes, change])
    try {
      await change.send()
    } catch (error) {
      trackException(error, { operation: change.operation })
      setErrorMessage(describeFetchError(error, change.failedMessage))
      ended()
      return
    }
    // Stored now, so it stays even if the map can't be read again.
    setStored((last) => last && { ...last, map: change.shown(last.map) })
    ended()
    await readAgain(change.anchorId)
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
          setStored({ map: loaded, anchor: null })
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'loadProjectMap' })
        setErrorMessage(describeFetchError(error, loadFailedMessage))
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
    map:
      stored && saving.reduce((map, change) => change.shown(map), stored.map),
    anchor: stored?.anchor ?? null,
    loading,
    notFound,
    errorMessage,
    errorDismissed: () => setErrorMessage(''),
    save,
    readAgain,
  }
}
