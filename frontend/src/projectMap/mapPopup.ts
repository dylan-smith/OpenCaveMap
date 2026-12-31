import { useState } from 'react'
import type { Point } from '../segments/map/stationPositions'
import type { ProjectMapSegment } from './api'
import { foundTarget } from './segmentTarget'
import type { SegmentTarget, TargetPlace } from './segmentTarget'

type PopupPlace = TargetPlace & {
  at: Point
  fraction: number
  typedNote: string | null
}

// The menu or panel open over the project map's drawing, of which there is one at a time: popup is the item it is on,
// among the segments as they are now, where on the page it is anchored, and how far along its shot it was opened, for
// a shot's, or null when none is open or its item has gone. What it shows is worked out from the item each time it is
// drawn, so it is never out of date, but for typedNote, the note being typed in a panel, or null until one is, which
// noteTyped takes. opened opens it on an item, and closed closes it. An open item that is on another segment than it was,
// as one is once a move of it to another segment's shot isn't saved, is followed there, and segmentChanged told its id.
export function useMapPopup(
  segments: ProjectMapSegment[],
  segmentChanged: (segmentId: number) => void,
) {
  const [place, setPlace] = useState<PopupPlace | null>(null)
  const item = foundTarget(place, segments)
  if (place && item && item.segment.id !== place.segmentId) {
    setPlace({ ...place, segmentId: item.segment.id })
    segmentChanged(item.segment.id)
  }
  return {
    popup: place && item && { ...item, at: place.at, fraction: place.fraction },
    typedNote: place?.typedNote ?? null,
    opened: ({ segment, target }: SegmentTarget, at: Point, fraction = 0) =>
      setPlace({
        segmentId: segment.id,
        target,
        at,
        fraction,
        typedNote: null,
      }),
    noteTyped: (typedNote: string) =>
      setPlace((last) => last && { ...last, typedNote }),
    closed: () => setPlace(null),
  }
}

export type MapPopup = ReturnType<typeof useMapPopup>
