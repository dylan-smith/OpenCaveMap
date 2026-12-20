import { useEffect, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { useFullWindow } from '../fullWindow'
import type { Point } from '../segments/map/stationPositions'
import { trackException } from '../telemetry'
import { getProjectMap } from './api'
import type { ProjectMap } from './api'
import { layOutGroups } from './groupLayout'
import type { MapStation } from './joinedSegments'
import { stationMenu } from './stationMenu'
import type { StationMenuContents } from './stationMenu'

// The project map page of one project, across the whole window below the app header (see useFullWindow): loading its project map, and the
// menu open on one of its stations. notFound is set when there is no such project among the user's. laidOut is every
// segment where the page draws it (see layOutGroups), and empty while loading and for a project with no segments.
// stationClicked opens the menu on a station where the pointer was, and menuClosed closes it.
export function useProjectMapScreen(projectId: number) {
  const [map, setMap] = useState<ProjectMap | null>(null)
  const [notFound, setNotFound] = useState(false)
  // The not-found page has the page's column, as it has everywhere else.
  useFullWindow(!notFound)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [menu, setMenu] = useState<StationMenuContents | null>(null)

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
          setMap(loaded)
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'loadProjectMap' })
        setErrorMessage(
          describeFetchError(error, 'Unable to load the project map.'),
        )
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
    loading,
    notFound,
    errorMessage,
    loaded: map !== null,
    laidOut: map === null ? [] : layOutGroups(map.groups),
    menu,
    stationClicked: (station: MapStation, at: Point) =>
      setMenu(stationMenu(projectId, station, at)),
    menuClosed: () => setMenu(null),
  }
}
