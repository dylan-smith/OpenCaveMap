import { useEffect, useRef, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { useFullWindow } from '../fullWindow'
import type { Point } from '../segments/map/stationPositions'
import { trackException } from '../telemetry'
import {
  deleteConnection,
  getProjectMap,
  removeConnectionFailedMessage,
} from './api'
import type { ProjectMap } from './api'
import { connectedSpots, stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import { useConnecting } from './connecting'
import { laidOutAt, layOutGroups } from './groupLayout'
import type { LayoutAnchor } from './groupLayout'
import { useMapFocus } from './mapFocus'
import { segmentsInOrder, selectedSegment } from './segmentSelection'
import type { ProjectMapView } from './segmentsDrawing'
import type { SegmentStation } from './segmentStation'
import { rowStationOrShot } from './segmentTarget'
import { stationMenu } from './stationMenu'
import type { StationMenuAction, StationMenuContents } from './stationMenu'

const loadFailedMessage = 'Unable to load the project map.'

// The anchor station of a spot: the station of it that stays where it is as the map is laid out again after a change
// at the spot, which is its first, lower segment number first.
function anchorStationOf({ stations }: MapSpot) {
  return stations[0]
}

// The project map page of one project, across the whole window below the app header (see useFullWindow): loading its
// project map, the menu open on one of its spots, and connecting (see useConnecting). notFound is set when there is no
// such project among the user's. laidOut is every segment where the page draws it (see layOutGroups), and empty while
// loading and for a project with no segments, and spots gives the spot each station is at (see connectedSpots).
// selection is what the column beside the drawing shows: the project's segments in number order, the one selected (see
// selectedSegment), and the unit system its readings are in. It is null while loading and for a project with no
// segments. segmentSelected selects another segment by its id, which leaves the drawing as it is. focus is what the
// pointer highlights on the list and the drawing, and the drawing's tooltip, which there is none of while the menu or
// the question about depths is open (see useMapFocus). rowClicked takes the key of a row of the list, and moves the
// drawing, which viewRef is for, to show that row's station or shot (see ProjectMapView). stationClicked takes a press
// on a station where the pointer was: while connecting it picks the station's spot, and otherwise it opens the spot's
// menu there. menuChosen does what an action of the menu chose, and menuClosed closes it. Once a connection is made or
// removed the project map is read again, laid out so the anchor station of the spot it was chosen from keeps its place
// in the drawing. A removal the API fails is shown in errorMessage, and the map is left as it was until it is next
// read.
export function useProjectMapScreen(projectId: number) {
  const [map, setMap] = useState<ProjectMap | null>(null)
  const [notFound, setNotFound] = useState(false)
  // The not-found page has the page's column, as it has everywhere else.
  useFullWindow(!notFound)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [menu, setMenu] = useState<StationMenuContents | null>(null)
  const [anchor, setAnchor] = useState<LayoutAnchor | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const viewRef = useRef<ProjectMapView>(null)

  const groups = map?.groups ?? []
  const laidOut = layOutGroups(groups, anchor)
  const segments = segmentsInOrder(groups)
  const selected = selectedSegment(segments, selectedId)
  const spots = connectedSpots(segments, map?.connections ?? [])
  const selection = map &&
    selected && { segments, selected, unitSystem: map.unitSystem }

  // Counts the reads after a change, so that only the latest one's result is shown.
  const reads = useRef(0)

  // Reads the project map again after a change to its connections, and lays it out so the anchor station stays where
  // it is now. A read overtaken by a later one is ignored. A successful read clears the message of an earlier failure.
  async function readAnchoredAt(anchorStation: SegmentStation) {
    const read = ++reads.current
    const at = laidOutAt(laidOut, stationId(anchorStation))
    try {
      const loaded = await getProjectMap(projectId)
      if (read === reads.current && loaded !== null) {
        setAnchor(at && { stationId: stationId(anchorStation), at })
        setMap(loaded)
        setErrorMessage('')
      }
    } catch (error) {
      trackException(error, { operation: 'loadProjectMap' })
      if (read === reads.current) {
        setErrorMessage(describeFetchError(error, loadFailedMessage))
      }
    }
  }

  // Once connected, the station pressed first is the anchor station.
  const connecting = useConnecting(projectId, groups, ({ from }) =>
    readAnchoredAt(from),
  )

  const focus = useMapFocus(
    selection,
    spots.spotOf,
    setSelectedId,
    menu !== null || connecting.depthQuestion !== '',
  )

  async function removeConnection(connectionId: number, at: MapSpot) {
    try {
      await deleteConnection(projectId, connectionId)
    } catch (error) {
      trackException(error, { operation: 'deleteConnection' })
      setErrorMessage(describeFetchError(error, removeConnectionFailedMessage))
      return
    }
    await readAnchoredAt(anchorStationOf(at))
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
    selection,
    segmentSelected: setSelectedId,
    focus,
    viewRef,
    rowClicked: (rowKey: string) => {
      const stationOrShot =
        selection && rowStationOrShot(selection.selected, rowKey)
      if (stationOrShot) {
        viewRef.current?.show(selection.selected.id, stationOrShot)
      }
    },
    laidOut,
    spots,
    connecting,
    menu,
    stationClicked: (station: SegmentStation, at: Point) => {
      const spot = spots.spotOf(station)
      if (connecting.connecting) {
        connecting.picked(spot)
      } else {
        setMenu(stationMenu(projectId, spot, map?.connections ?? [], at))
      }
    },
    menuChosen: (action: StationMenuAction) => {
      setMenu(null)
      if (action.kind === 'connect') {
        connecting.started(action.from)
      } else {
        void removeConnection(action.connectionId, action.at)
      }
    },
    menuClosed: () => setMenu(null),
  }
}
