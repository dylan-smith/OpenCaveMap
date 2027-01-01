import type { UnitSystem } from '../projects/api'
import { placingGuideText } from '../segments/entry/placingGuideText'
import type {
  PlacedUnsurveyedLine,
  Placing,
  PlacingGuide,
} from '../segments/map/placingSteps'
import type { ProjectMapSegment } from './api'
import type { LaidOutSegment } from './groupLayout'
import type { NewItemId } from './itemId'
import { fromMetres } from './metres'
import type { ShotItem } from './shotItems'
import { wholeDrawing } from './wholeDrawing'

// Placing an unsurveyed line on the drawing of every segment, where a segment map places one on its own.

// An unsurveyed line placed on a segment: the line as it is saved, not stored yet, and the position along the segment
// of the shot it is off.
export type SegmentUnsurveyedLine = {
  segment: ProjectMapSegment
  item: ShotItem<'unsurveyedLines'>
  shot: number
}

// The unsurveyed line placed on the drawing of every segment, on the segment whose shot it is off: placed names the
// shot by its place among every segment's (see wholeDrawing). New, with no note, and with the id given. Null where
// there is no such shot.
export function onItsSegment(
  laidOut: LaidOutSegment[],
  { shot: place, ...placement }: PlacedUnsurveyedLine,
  id: NewItemId,
): SegmentUnsurveyedLine | null {
  const at = wholeDrawing(laidOut).stationAt(place)
  const shot = at?.segment.shots.at(at.station)
  return at && shot
    ? {
        segment: at.segment,
        item: { ...placement, id, shotId: shot.id, note: null },
        shot: at.station,
      }
    : null
}

// Placing as the page keeps it: a start once chosen is kept with its shot's id, as the shot's place among every
// segment's can change while the line is being aimed, when the map is read again after a change.
export type KeptPlacing = { placing: Placing; shotId: number | null }

export function keptPlacing(
  laidOut: LaidOutSegment[],
  placing: Placing | null,
): KeptPlacing | null {
  if (placing === null) {
    return null
  }
  const at =
    placing.step === 'aim'
      ? wholeDrawing(laidOut).stationAt(placing.start.shot)
      : null
  return { placing, shotId: at?.segment.shots.at(at.station)?.id ?? null }
}

// Placing as the drawing takes it, with its start's shot where it is now among the segments laid out. A start whose
// shot has gone is to be chosen again.
export function placingShown(
  laidOut: LaidOutSegment[],
  kept: KeptPlacing | null,
): Placing | null {
  if (kept?.placing.step !== 'aim') {
    return kept && kept.placing
  }
  const { placing, shotId } = kept
  const { starts } = wholeDrawing(laidOut)
  for (const [index, { segment }] of laidOut.entries()) {
    const shot = segment.shots.findIndex(({ id }) => id === shotId)
    if (shot >= 0) {
      const start = { ...placing.start, shot: starts[index] + shot }
      return { ...placing, start }
    }
  }
  return { step: 'start', pointer: placing.pointer }
}

// What placing's guide says on the project map, as on a segment map, whose distances are in the project's unit system
// where the project map's are in metres.
export function segmentGuideText(guide: PlacingGuide, unitSystem: UnitSystem) {
  return placingGuideText(
    guide.step === 'start'
      ? {
          ...guide,
          offsetDistance: fromMetres(guide.offsetDistance, unitSystem),
        }
      : guide,
    unitSystem,
  )
}
