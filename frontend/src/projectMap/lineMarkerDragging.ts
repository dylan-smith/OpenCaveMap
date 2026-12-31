import type { LineMarkerDrop } from '../segments/map/lineMarkerDrag'
import type { ProjectMapSegment } from './api'
import { useItemDragging } from './itemDragging'
import type { LineMarkerSaves } from './lineMarkerSaves'
import type { MapChange } from './storedMap'

// What a drag of a line marker changes of it: the shot of its segment it is on and its position along it. Null where it
// is where the drag took it from, or the segment has no such shot.
function lineMarkerChanges(
  segment: ProjectMapSegment,
  { shot, position }: LineMarkerDrop,
  from: LineMarkerDrop,
) {
  return shot >= segment.shots.length ||
    (shot === from.shot && position === from.position)
    ? null
    : { shotId: segment.shots[shot].id, position }
}

// Dragging the line markers of the project map (see useItemDragging).
export function useLineMarkerDragging(
  segments: ProjectMapSegment[],
  saves: LineMarkerSaves,
  save: (change: MapChange) => void,
) {
  return useItemDragging(segments, saves, lineMarkerChanges, save)
}
