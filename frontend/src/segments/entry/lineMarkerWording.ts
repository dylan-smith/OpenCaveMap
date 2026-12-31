import type {
  LineMarkerColor,
  LineMarkerDirection,
  LineMarkerType,
} from '../api'
import type { ListedSegment } from './denseRows'
import { findLineMarker } from './lineMarkerDraft'
import { oneLine } from './oneLine'
import { shotLabel, stationLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Each color a line marker can be, by its name, in the order a line marker's panel offers them.
const colorNames: Record<LineMarkerColor, string> = {
  white: 'White',
  yellow: 'Yellow',
  orange: 'Orange',
  red: 'Red',
  pink: 'Pink',
  green: 'Green',
  blue: 'Blue',
  black: 'Black',
}

export const colorChoices = (Object.keys(colorNames) as LineMarkerColor[]).map(
  (color) => ({ value: color, label: colorNames[color] }),
)

// Which way an arrow on the shot at this position along the segment points, by the station it points towards, as in
// "Points towards Station 3.1". The shot runs from the station at its own position to the one after it.
function directionText(
  segment: ListedSegment,
  shot: number,
  direction: LineMarkerDirection,
) {
  const station = direction === 'towardsFrom' ? shot : shot + 1
  return `Points towards ${stationLabel(segment, station)}`
}

// Both ways an arrow on the shot at this position along the segment can point, in the order its panel offers them.
export function directionChoices(draft: Draft, shot: number) {
  return (['towardsFrom', 'towardsTo'] as const).map((direction) => ({
    value: direction,
    label: directionText(draft, shot, direction),
  }))
}

// Each type of line marker by its name, as it is written within a sentence.
const typeNames: Record<LineMarkerType, string> = {
  arrow: 'arrow',
  cookie: 'cookie',
  rem: 'REM',
}

// The line markers the shot's menu adds, each with its item's text, in the order it offers them.
export const lineMarkerAdditions = (['arrow', 'cookie', 'rem'] as const).map(
  (type) => ({ type, text: `Add ${typeNames[type]} here` }),
)

// What a line marker's panel is headed with, naming its type and the shot it is on, as in "Cookie on Shot 3.2".
export function lineMarkerHeading(
  draft: Draft,
  shot: number,
  type: LineMarkerType,
) {
  const name = typeNames[type]
  return `${name[0].toUpperCase()}${name.slice(1)} on ${shotLabel(draft, shot)}`
}

// What the line marker with this key says on one line, as the segment map's tooltip shows it: its color and type, its
// shot's label, the station an arrow points towards, then its note, if it has one, such as "White arrow · Shot 3.2 ·
// Points towards Station 3.2 · Exit" or "Red cookie · Shot 3.2 · Exit". A line marker that has gone says nothing.
export function lineMarkerText(segment: ListedSegment, key: string) {
  const found = findLineMarker(segment, key)
  if (found === null) {
    return undefined
  }
  const { shot, item: lineMarker } = found
  return oneLine([
    `${colorNames[lineMarker.color]} ${typeNames[lineMarker.type]}`,
    shotLabel(segment, shot),
    lineMarker.direction === null
      ? ''
      : directionText(segment, shot, lineMarker.direction),
    lineMarker.note,
  ])
}
