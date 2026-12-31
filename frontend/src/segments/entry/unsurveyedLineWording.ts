import type { UnitSystem } from '../../projects/api'
import { lengthUnit, roundLength } from '../readings'
import type { ListedSegment } from './denseRows'
import { oneLine } from './oneLine'
import { shotLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'
import { findUnsurveyedLine } from './unsurveyedLineDraft'

// A distance off the surveyed line, rounded as a distance is shown, with its unit, such as "3.25 m".
export function offsetText(offsetDistance: number, unitSystem: UnitSystem) {
  return `${roundLength(offsetDistance, unitSystem)} ${lengthUnit(unitSystem)}`
}

// A compass direction in whole degrees, from 0 up to 359, such as "45°".
export function degreesText(direction: number) {
  return `${Math.round(direction) % 360}°`
}

// What an unsurveyed line's panel is headed with, naming the shot it is off, as in "Unsurveyed line off Shot 3.2".
export function unsurveyedLineHeading(draft: Draft, shot: number) {
  return `Unsurveyed line off ${shotLabel(draft, shot)}`
}

// What an unsurveyed line's panel says of where it is, in the draft's unit system: how far it is off the surveyed line,
// as in "3 m off the surveyed line", and which way it heads, as in "Heading 45°".
export function unsurveyedLinePlaceText(
  line: { offsetDistance: number; direction: number },
  unitSystem: UnitSystem,
) {
  return {
    offset: `${offsetText(line.offsetDistance, unitSystem)} off the surveyed line`,
    direction: `Heading ${degreesText(line.direction)}`,
  }
}

// What the unsurveyed line with this key says on one line, as the segment map's tooltip shows it: how far it is off
// its shot, which way it heads, then its note, if it has one, such as "Unsurveyed line · 3 m off Shot 3.2 · heading 45°
// · Red line". One that has gone says nothing.
export function unsurveyedLineText(segment: ListedSegment, key: string) {
  const found = findUnsurveyedLine(segment, key)
  if (found === null) {
    return undefined
  }
  const { shot, item: line } = found
  return oneLine([
    'Unsurveyed line',
    `${offsetText(line.offsetDistance, segment.unitSystem)} off ${shotLabel(segment, shot)}`,
    `heading ${degreesText(line.direction)}`,
    line.note,
  ])
}
