import { useEffect, useState } from 'react'
import {
  placingButtonEnabled,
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
import type { ViewportButton } from './segmentViewport'
import type { Point } from './stationPositions'

// What the button that places an unsurveyed line says, and anything else that starts placing as it does.
export const addUnsurveyedLine = 'Add unsurveyed line'

// Placing an unsurveyed line as the screen keeps it, so that more than the segment map's button can start it: the
// placing under way, or null, and what sets it.
export function usePlacingState() {
  return useState<Placing | null>(null)
}

export type PlacingState = ReturnType<typeof usePlacingState>

// What a segment map that places unsurveyed lines is given: state is the placing under way (see usePlacingState),
// placed reports each one placed, and guideText words what placing shows beside the pointer, in the project's unit
// system (see PlacingGuide).
export type UnsurveyedLinePlacingProps = {
  state: PlacingState
  placed: (line: PlacedUnsurveyedLine) => void
  guideText: (guide: PlacingGuide) => string
}

// What the pointer does on the drawing while placing, for usePlacingPointer to call, each with where the pointer is
// on the drawing, in its units. target is the shot placing would highlight with the pointer there, move follows the
// pointer, or takes it off the drawing for null, and commit takes a click or a finger's lift there.
export type PlacingPointer = {
  target: (pointer: Point) => SegmentMapTarget | undefined
  move: (pointer: Point | null) => void
  commit: (pointer: Point) => void
}

// The button that starts and ends placing (see placingButtonEnabled), and whether placing is under way.
export type PlacingButton = ViewportButton & { pressed: boolean }

// The button that starts placing and, pressed again, ends it, given the placing under way and where each station is
// drawn, or would be (see stationPositions).
export function placingButton(
  [placing, setPlacing]: PlacingState,
  points: Point[],
): PlacingButton {
  return {
    enabled: placingButtonEnabled(placing, points),
    pressed: placing !== null,
    press: () => setPlacing(placingPressed),
  }
}

// Placing an unsurveyed line on a segment map by eye, given where each station is drawn and scale, how many of the
// drawing's units one of the readings' is (see drawingScale): its button (see placingButton), the guide it shows, and,
// while it is under way, what the pointer does (see placingSteps), the drawing's crosshair cursor, and that the segment
// map's tooltip is hidden. Escape ends it too, at either step, leaving nothing placed. One press of the button places
// one line, through props.placed, and ends placing. The placing under way is props.state's, so whatever else is given
// it can start placing too. Placing is offered only on a segment map that is zoomable, whose buttons the button joins,
// and given props; otherwise this is null. On a drawing of several segments, segmentStarts is where each segment's
// stations start among the points, and a line placed is off the nearest shot of any of them.
export function useUnsurveyedLinePlacing(
  points: Point[],
  scale: number,
  props: UnsurveyedLinePlacingProps | undefined,
  zoomable: boolean,
  segmentStarts?: number[],
) {
  const placing = props?.state[0] ?? null
  const setPlacing = props?.state[1]
  const active = placing !== null

  useEffect(() => {
    if (!active) {
      return
    }
    // Taken as it comes down, before the screen's own Escape, which leaves map mode, and kept from it.
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        setPlacing?.(null)
      }
    }
    document.addEventListener('keydown', cancel, true)
    return () => document.removeEventListener('keydown', cancel, true)
  }, [active, setPlacing])

  if (props === undefined || setPlacing === undefined || !zoomable) {
    return null
  }
  const guideOf = (at: Placing) =>
    placingGuide(at, points, scale, segmentStarts)
  const guide = placing && guideOf(placing)
  const button = placingButton(props.state, points)
  const pointer: PlacingPointer | null = placing && {
    target: (at) => placingTarget(guideOf(placingMoved(placing, at))),
    move: (at) =>
      setPlacing((previous) => previous && placingMoved(previous, at)),
    commit: (at) => {
      const next = placingCommitted(placing, at, points, scale, segmentStarts)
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
    cursor: active ? ('crosshair' as const) : undefined,
    hidesTooltip: active,
  }
}
