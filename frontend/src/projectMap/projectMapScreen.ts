import { useRef, useState } from 'react'
import { useFullWindow } from '../fullWindow'
import type { Point } from '../segments/map/stationPositions'
import {
  deleteConnection,
  pointMarksFailedMessage,
  removeConnectionFailedMessage,
  setPointMarks,
} from './api'
import { connectedSpots, stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import { useConnecting } from './connecting'
import { lineMarkerChanges, unsurveyedLineChanges } from './dragChanges'
import { layOutGroups } from './groupLayout'
import { useItemDragging } from './itemDragging'
import { lineMarkerSaves } from './lineMarkerSaves'
import { useMapFocus } from './mapFocus'
import { useMapPopup } from './mapPopup'
import { markPoint } from './pointMarks'
import { segmentsInOrder, selectedSegment } from './segmentSelection'
import type { ProjectMapView } from './segmentsDrawing'
import type { SegmentStation } from './segmentStation'
import { rowItem } from './segmentTarget'
import type { SegmentTarget } from './segmentTarget'
import { useShotEditing } from './shotEditing'
import { stationMenu } from './stationMenu'
import type { StationMenuAction } from './stationMenu'
import { useStoredMap } from './storedMap'
import type { MapChange } from './storedMap'
import { useUnsurveyedLineAdding } from './unsurveyedLineAdding'
import { useUnsurveyedLineEditing } from './unsurveyedLineEditing'
import { unsurveyedLineSaves } from './unsurveyedLineSaves'

// The id of a spot's anchor station: the station of it that stays where it is as the map is laid out again after a
// change at the spot, which is its first, lower segment number first.
function anchorIdOf({ stations }: MapSpot) {
  return stationId(stations[0])
}

// The project map page of one project, across the whole window below the app header (see useFullWindow): its project
// map, with each change made on it saved straight away (see useStoredMap), the menu open on one of its spots, and
// connecting (see useConnecting). notFound is set when there is no such project among the user's. laidOut is every
// segment where the page draws it (see layOutGroups), and empty while loading and for a project with no segments, and
// spots gives the spot each station is at (see connectedSpots).
// selection is what the column beside the drawing shows: the project's segments in number order, the one selected (see
// selectedSegment), and the unit system its readings are in. It is null while loading and for a project with no
// segments. segmentSelected selects another segment by its id, which leaves the drawing as it is. focus is what the
// pointer and the open menu highlight on the list and the drawing, and the drawing's tooltip, which there is none of
// while the menu or the question about depths is open (see useMapFocus).
// rowClicked takes the key of a row of the list, and moves the drawing, which viewRef is for, to show that row's
// station or shot (see ProjectMapView). stationClicked takes a press on a station where the pointer was: while
// connecting it only picks the station's spot, and otherwise it selects the segment the list shows for it, as hover
// does, and opens the spot's menu there. menuChosen does what an action of the menu chose, and menuClosed closes it.
// itemClicked takes a press on a shot, a line marker or an unsurveyed line, and opens its menu or panel in the same
// way, which shotEditing and unsurveyedLineEditing have (see useShotEditing and useUnsurveyedLineEditing), and is
// undefined while connecting, so that a press finds the station under a line marker, and drags nothing. moves takes a
// drag of a line marker or an unsurveyed line, and saves it where it is dropped (see useItemDragging). adding places a
// new unsurveyed line, from empty space's menu or the drawing's button, and is off while connecting (see
// useUnsurveyedLineAdding): one placed is saved, and its segment selected. loadError is why there is no map to draw,
// and changeError what went wrong since, in a change or in connecting, until changeErrorDismissed is called.
export function useProjectMapScreen(projectId: number) {
  const { anchor, loading, notFound, errorMessage, ...stored } =
    useStoredMap(projectId)
  // The not-found page has the page's column, as it has everywhere else.
  useFullWindow(!notFound)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const viewRef = useRef<ProjectMapView>(null)
  const [saves] = useState(() => ({
    lineMarkers: lineMarkerSaves(projectId),
    unsurveyedLines: unsurveyedLineSaves(projectId),
  }))

  // Everything the page draws, lists and finds comes from this, where an item keeps its key (see itemSaves).
  const map =
    stored.map &&
    saves.lineMarkers.drawn(saves.unsurveyedLines.drawn(stored.map))
  const groups = map?.groups ?? []
  const connections = map?.connections ?? []
  const laidOut = layOutGroups(groups, anchor)
  const segments = segmentsInOrder(groups)
  const selected = selectedSegment(segments, selectedId)
  const spots = connectedSpots(segments, connections)
  const selection = map &&
    selected && { segments, selected, unitSystem: map.unitSystem }
  const popups = useMapPopup(segments)
  const { popup } = popups

  // Once connected, the station pressed first is the anchor station.
  const connecting = useConnecting(projectId, groups, ({ from }) =>
    stored.readAgain(stationId(from)),
  )

  const focus = useMapFocus(
    selection,
    spots.spotOf,
    setSelectedId,
    popup,
    connecting.depthQuestion !== '',
  )

  // Opens an item's menu or panel. Every click on the drawing that opens one comes here, so none opens while
  // connecting. While an unsurveyed line is placed a station's button still opens its menu, which ends placing.
  function openPopup(item: SegmentTarget, at: Point, fraction?: number) {
    if (!connecting.connecting) {
      adding.ended()
      focus.targetSelected(item)
      popups.opened(item, at, fraction)
    }
  }

  function errorDismissed() {
    stored.errorDismissed()
    connecting.errorDismissed()
  }

  // Saves a change, which takes any message of an earlier one with it.
  function save(change: MapChange) {
    errorDismissed()
    void stored.save(change)
  }

  const shotEditing = useShotEditing(
    projectId,
    map?.unitSystem ?? null,
    popups,
    saves.lineMarkers,
    save,
  )
  const lineMarkerDragging = useItemDragging(
    segments,
    saves.lineMarkers,
    lineMarkerChanges,
    save,
  )
  const unsurveyedLineDragging = useItemDragging(
    segments,
    saves.unsurveyedLines,
    unsurveyedLineChanges,
    save,
  )
  const unsurveyedLineEditing = useUnsurveyedLineEditing(
    map?.unitSystem ?? null,
    popups,
    saves.unsurveyedLines,
    save,
  )
  const adding = useUnsurveyedLineAdding(
    laidOut,
    map?.unitSystem ?? 'metric',
    connecting.connecting,
    (line) => {
      setSelectedId(line.segment.id)
      unsurveyedLineEditing.placed(line)
    },
  )

  function menuChosen(action: StationMenuAction) {
    popups.closed()
    errorDismissed()
    switch (action.kind) {
      case 'mark':
        save({
          send: () =>
            setPointMarks(projectId, anchorIdOf(action.at), action.marks),
          shown: (last) => markPoint(last, action.at, action.marks),
          anchorId: anchorIdOf(action.at),
          operation: 'setPointMarks',
          failedMessage: pointMarksFailedMessage,
        })
        break
      case 'connect':
        connecting.started(action.from)
        break
      case 'removeConnection':
        save({
          send: () => deleteConnection(projectId, action.connectionId),
          // Drawn once it is stored, as the API works out where its segments lie apart.
          shown: (last) => last,
          anchorId: anchorIdOf(action.at),
          operation: 'deleteConnection',
          failedMessage: removeConnectionFailedMessage,
        })
        break
    }
  }

  return {
    loading,
    notFound,
    loadError: map === null ? errorMessage : '',
    changeError: (map && errorMessage) || connecting.errorMessage,
    changeErrorDismissed: errorDismissed,
    loaded: map !== null,
    selection,
    segmentSelected: setSelectedId,
    focus,
    viewRef,
    rowClicked: (rowKey: string) => {
      const item = selection && rowItem(selection.selected, rowKey)
      if (item) {
        viewRef.current?.show(selection.selected.id, item)
      }
    },
    laidOut: lineMarkerDragging.shown(unsurveyedLineDragging.shown(laidOut)),
    spots,
    connecting,
    menu:
      popup && 'station' in popup.target
        ? stationMenu(
            projectId,
            spots.spotOf({
              segment: popup.segment,
              station: popup.target.station,
            }),
            connections,
            popup.at,
          )
        : null,
    stationClicked: ({ segment, station }: SegmentStation, at: Point) => {
      connecting.picked(spots.spotOf({ segment, station }))
      openPopup({ segment, target: { station } }, at)
    },
    menuChosen,
    menuClosed: popups.closed,
    itemClicked: connecting.connecting ? undefined : openPopup,
    moves: {
      lineMarker: lineMarkerDragging.moves,
      unsurveyedLine: unsurveyedLineDragging.moves,
    },
    shotEditing,
    unsurveyedLineEditing,
    adding,
  }
}
