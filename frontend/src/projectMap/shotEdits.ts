import type { UnitSystem } from '../projects/api'
import type { LineMarkerType, ShotType } from '../segments/api'
import { newLineMarkerValues } from '../segments/entry/lineMarkerDraft'
import { shotMenu } from '../segments/entry/shotMenuState'
import { setShotType, shotTypeFailedMessage } from './api'
import type { NewItemId } from './itemId'
import { listedSegment } from './listedSegment'
import type { MapPopup } from './mapPopup'
import { targetRow } from './segmentTarget'
import { changeShotType } from './shotChanges'
import type { ShotItem } from './shotItems'
import type { MapChange } from './storedMap'

type Popup = MapPopup['popup']

// The shot whose menu is open, or null for none: what the menu shows, the shot's position along its segment, its
// id, and its anchor station's (see MapChange), the one the shot runs from.
export function openShot(popup: Popup, unitSystem: UnitSystem | null) {
  if (!popup || !unitSystem || !('shot' in popup.target)) {
    return null
  }
  const { segment, target, at, fraction } = popup
  const row = targetRow(popup)
  const menu =
    row === null
      ? null
      : shotMenu(listedSegment(segment, unitSystem), { row, at, fraction })
  return (
    menu && {
      menu,
      shot: target.shot,
      shotId: segment.shots[target.shot].id,
      anchorId: segment.stations[target.shot].id,
    }
  )
}

type OpenShot = NonNullable<ReturnType<typeof openShot>>

// A new line marker of this type where the open shot was clicked, named id.
export function newShotLineMarker(
  { menu, shotId }: OpenShot,
  type: LineMarkerType,
  id: NewItemId,
): ShotItem<'lineMarkers'> {
  return { ...newLineMarkerValues(type, menu.fraction), id, shotId }
}

// Sets the shot's type. The changes to one shot's type are stored in the order they were made.
export function shotTypeChange(
  projectId: number,
  { shotId, anchorId }: Pick<OpenShot, 'shotId' | 'anchorId'>,
  type: ShotType,
): MapChange {
  return {
    send: () => setShotType(projectId, shotId, type),
    shown: (map) => changeShotType(map, shotId, type),
    anchorId,
    shotIds: [shotId],
    operation: 'setShotType',
    failedMessage: shotTypeFailedMessage,
  }
}
