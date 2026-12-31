import {
  deleteConnection,
  pointMarksFailedMessage,
  removeConnectionFailedMessage,
  setPointMarks,
} from './api'
import type { ProjectMapMarks } from './api'
import { stationId } from './connectedSpots'
import type { MapSpot } from './connectedSpots'
import { changedMarks, markPoint } from './pointMarks'
import type { MapChange } from './storedMap'

// The changes a station's menu makes to the project map (see MapChange), each to a spot. The spot's first station, lower
// segment number first, stays where it is as the map is laid out again. Each writes to every station there, so changes
// to one spot are stored in the order they were made.
function atSpot({ stations }: MapSpot) {
  const stationIds = stations.map(stationId)
  return { anchorId: stationIds[0], stationIds }
}

// Marks a spot, or unmarks it: its marks as they are stored when it is sent, with the change made to them, so that an
// earlier change that failed isn't stored with it.
export function markChange(
  projectId: number,
  spot: MapSpot,
  change: Partial<ProjectMapMarks>,
): MapChange {
  const at = atSpot(spot)
  return {
    ...at,
    send: (stored) =>
      setPointMarks(
        projectId,
        at.anchorId,
        changedMarks(stored, at.anchorId, change),
      ),
    shown: (map) => markPoint(map, spot, change),
    operation: 'setPointMarks',
    failedMessage: pointMarksFailedMessage,
  }
}

// Removes a connection at a spot. It is drawn once it is stored, as the API works out where its segments lie apart.
export function removeConnectionChange(
  projectId: number,
  spot: MapSpot,
  connectionId: number,
): MapChange {
  return {
    ...atSpot(spot),
    send: () => deleteConnection(projectId, connectionId),
    shown: (map) => map,
    operation: 'deleteConnection',
    failedMessage: removeConnectionFailedMessage,
  }
}
