import { useState } from 'react'
import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapSegment } from './api'
import { foundTarget } from './segmentTarget'
import type { SegmentTarget, TargetPlace } from './segmentTarget'

// The menu or panel open over the project map's drawing, of which there is one at a time: popup is the item it is on,
// among the segments as they are now, and where on the page it is anchored, or null when none is open or its item has
// gone. What it shows is worked out from the item each time it is drawn, so it is never out of date. opened opens it on
// an item, and closed closes it.
export function useMapPopup(segments: ProjectMapSegment[]) {
  const [place, setPlace] = useState<(TargetPlace & { at: Point }) | null>(null)
  const item = foundTarget(place, segments)
  return {
    popup: place && item && { ...item, at: place.at },
    opened: ({ segment, target }: SegmentTarget, at: Point) =>
      setPlace({ segmentId: segment.id, target, at }),
    closed: () => setPlace(null),
  }
}
