import { useEffect, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { useFullWindow } from '../fullWindow'
import type { Point } from '../segments/map/stationPositions'
import { trackException } from '../telemetry'
import { getProjectMap } from './api'
import type { ProjectMap } from './api'
import { connectedPoints, stationId } from './connectedPoints'
import { useConnecting } from './connecting'
import { laidOutAt, layOutGroups } from './groupLayout'
import type { LayoutAnchor } from './groupLayout'
import type { MapStation } from './joinedSegments'
import { stationMenu } from './stationMenu'
import type { StationMenuAction, StationMenuContents } from './stationMenu'

const loadFailedMessage = 'Unable to load the project map.'

// The project map page of one project, across the whole window below the app header (see useFullWindow): loading its
// project map, the menu open on one of its points, and connecting (see useConnecting). notFound is set when there is no
// such project among the user's. laidOut is every segment where the page draws it (see layOutGroups), and empty while
// loading and for a project with no segments, and points gives the point each station is at (see connectedPoints).
// stationClicked takes a press on a station where the pointer was: while connecting it picks the station's point, and
// otherwise it opens the point's menu there. menuChosen does what an action of the menu chose, and menuClosed closes
// it. Once a connection is made the project map is loaded again, laid out so the first station stays where it was.
export function useProjectMapScreen(projectId: number) {
  const [map, setMap] = useState<ProjectMap | null>(null)
  const [notFound, setNotFound] = useState(false)
  // The not-found page has the page's column, as it has everywhere else.
  useFullWindow(!notFound)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [menu, setMenu] = useState<StationMenuContents | null>(null)
  const [anchor, setAnchor] = useState<LayoutAnchor | null>(null)

  const groups = map?.groups ?? []
  const laidOut = layOutGroups(groups, anchor)
  const points = connectedPoints(
    groups.flatMap(({ segments }) => segments),
    map?.connections ?? [],
  )

  const connecting = useConnecting(projectId, groups, async ({ from }) => {
    const at = laidOutAt(laidOut, stationId(from))
    try {
      const loaded = await getProjectMap(projectId)
      if (loaded !== null) {
        setAnchor(at && { stationId: stationId(from), at })
        setMap(loaded)
      }
    } catch (error) {
      trackException(error, { operation: 'loadProjectMap' })
      setErrorMessage(describeFetchError(error, loadFailedMessage))
    }
  })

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
    loading,
    notFound,
    errorMessage,
    loaded: map !== null,
    laidOut,
    points,
    connecting,
    menu,
    stationClicked: (station: MapStation, at: Point) => {
      const point = points.pointOf(station)
      if (connecting.connecting) {
        connecting.picked(point)
      } else {
        setMenu(stationMenu(projectId, point, at))
      }
    },
    menuChosen: (action: StationMenuAction) => {
      setMenu(null)
      connecting.started(action.from)
    },
    menuClosed: () => setMenu(null),
  }
}
