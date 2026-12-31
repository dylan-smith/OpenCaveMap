import {
  createLineMarker,
  deleteLineMarker,
  lineMarkerFailedMessage,
  replaceLineMarker,
} from './api'
import { itemSaves } from './itemSaves'
import type { ItemSaves } from './itemSaves'

// Saves the changes to a project's line markers, one at a time for each (see itemSaves).
export function lineMarkerSaves(projectId: number) {
  return itemSaves({
    list: 'lineMarkers',
    create: (lineMarker) => createLineMarker(projectId, lineMarker),
    replace: (lineMarker) => replaceLineMarker(projectId, lineMarker),
    remove: (id) => deleteLineMarker(projectId, id),
    name: 'LineMarker',
    failedMessage: lineMarkerFailedMessage,
  })
}

export type LineMarkerSaves = ItemSaves<'lineMarkers'>
