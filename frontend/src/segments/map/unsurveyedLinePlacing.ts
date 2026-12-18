import { useEffect, useState } from 'react'
import {
  placingCommitted,
  placingGuide,
  placingMoved,
  placingPressed,
  placingTarget,
} from './placingSteps'
import type {
  PlacedUnsurveyedLine,
  Placing,
  PlacingGuide,
} from './placingSteps'
import type { SegmentMapTarget } from './pointerTarget'
import type { Point } from './stationPositions'

// What a segment map that places unsurveyed lines is given: placed reports each one placed, and guideText words what
// placing shows beside the pointer, in the project's unit system (see PlacingGuide).
export type UnsurveyedLinePlacingProps = {
  placed: (line: PlacedUnsurveyedLine) => void
  guideText: (guide: PlacingGuide) => string
}

// What the pointer does on the drawing while placing, for useSegmentMapPointer to call, each with where the pointer is
// on the drawing, in its units. target is the shot placing would highlight with the pointer there, move follows the
// pointer, or takes it off the drawing for null, and commit takes a click or a finger's lift there.
export type PlacingPointer = {
  target: (pointer: Point) => SegmentMapTarget | undefined
  move: (pointer: Point | null) => void
  commit: (pointer: Point) => void
}

// The button that starts and ends placing: whether it can be pressed, which it can while a shot is drawn or placing is
// under way, whether placing is under way, and what pressing it does.
export type PlacingButton = {
  enabled: boolean
  pressed: boolean
  press: () => void
}

// Placing an unsurveyed line on a segment map by eye, given where each station is drawn and scale, how many of the
// drawing's units one of the readings' is (see drawingScale): its button, which starts placing and, pressed again,
// ends it, the guide it shows, and, while it is under way, what the pointer does (see placingSteps). Escape ends it
// too, at either step, leaving nothing placed. One press of the button places one line, through props.placed, and
// ends placing. Null without props, for a segment map that doesn't place them.
export function useUnsurveyedLinePlacing(
  points: Point[],
  scale: number,
  props: UnsurveyedLinePlacingProps | undefined,
) {
  const [placing, setPlacing] = useState<Placing | null>(null)
  const active = placing !== null

  useEffect(() => {
    if (!active) {
      return
    }
    // Taken as it comes down, before the screen's own Escape, which leaves map mode, and kept from it.
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        setPlacing(null)
      }
    }
    document.addEventListener('keydown', cancel, true)
    return () => document.removeEventListener('keydown', cancel, true)
  }, [active])

  if (props === undefined) {
    return null
  }
  const guide = placing && placingGuide(placing, points, scale)
  const button: PlacingButton = {
    enabled: active || points.length > 1,
    pressed: active,
    press: () => setPlacing(placingPressed),
  }
  const pointer: PlacingPointer | null = placing && {
    target: (at) =>
      placingTarget(placingGuide(placingMoved(placing, at), points, scale)),
    move: (at) =>
      setPlacing((previous) => previous && placingMoved(previous, at)),
    commit: (at) => {
      const next = placingCommitted(placing, at, points, scale)
      setPlacing(next.placing)
      if (next.placed !== null) {
        props.placed(next.placed)
      }
    },
  }
  return {
    button,
    pointer,
    guide,
    guideText: guide ? props.guideText(guide) : '',
  }
}
