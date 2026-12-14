import type { Point } from './stationPositions'
import type { Viewport } from './viewport'

// The rules of a drag on a segment map (see useSegmentMapDrag).

// The pointer whose button is down on the drawing: where the drag pans from, in pixels on the page, and the view shown
// there, the view the drag last set, and whether it has moved far enough to be a drag.
export type DragPress = {
  pointerId: number
  from: Point
  view: Viewport
  set: Viewport
  dragging: boolean
}

// Whether a press starts a drag: the primary mouse button, where the view can pan.
export function startsDrag(
  canPan: boolean,
  pointerType: string,
  button: number,
) {
  return canPan && pointerType === 'mouse' && button === 0
}

// Whether the primary button is among those held, from a pointer event's buttons.
export function holdsPrimary(buttons: number) {
  return (buttons & 1) === 1
}

// The drawing's cursor: a grabbing hand during a drag, a grab hand where it can pan, and otherwise the default.
export function dragCursor(dragging: boolean, canPan: boolean) {
  if (dragging) {
    return 'grabbing'
  }
  return canPan ? 'grab' : undefined
}

function sameViewport(a: Viewport, b: Viewport) {
  return a.zoom === b.zoom && a.pan.x === b.pan.x && a.pan.y === b.pan.y
}

// The press to pan from, with the pointer at a point and a view shown. While the view shown is the one the drag last
// set, the press as it is, so the drag follows the hand from where it went down, past a limit and back. Once something
// else has changed the view, such as a zoom or a resize, the press starts again from the pointer and that view, so the
// drag never undoes what it didn't do.
export function dragAnchor(
  press: DragPress,
  shown: Viewport,
  at: Point,
): DragPress {
  if (sameViewport(shown, press.set)) {
    return press
  }
  return { ...press, from: at, view: shown, set: shown }
}
