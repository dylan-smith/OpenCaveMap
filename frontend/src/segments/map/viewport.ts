import type { Box } from './fitToBox'
import type { Point } from './stationPositions'

// A viewport on a segment map: a zoom and a pan applied on top of the fitted positions. A zoom of z draws each station at
// its fitted position scaled by z about the drawing's centre, then moved by the pan, both in the drawing's units. The
// fitted view is zoom 1 with no pan.
export type Viewport = { zoom: number; pan: Point }

export const fittedViewport: Viewport = { zoom: 1, pan: { x: 0, y: 0 } }

// A change of a view, from the view and the frame it is in (see ViewportFrame below): a button's step, a wheel's notch,
// or a gesture's move.
export type ViewportChange = (view: Viewport, frame: ViewportFrame) => Viewport

// The furthest zoom in, as a multiple of the fitted view, and how far a press of "Zoom in" or "Zoom out" goes.
const maxZoom = 50
const zoomStep = 1.5

type Bounds = { minX: number; maxX: number; minY: number; maxY: number }

// What a view is applied to: the drawing's box, and the bounds of the fitted positions in it. A segment with fewer
// than two stations, or with all of them in one place, has no bounds, and only the fitted view.
export type ViewportFrame = { box: Box; bounds: Bounds | null }

export function viewportFrame(fitted: Point[], box: Box): ViewportFrame {
  const xs = fitted.map((point) => point.x)
  const ys = fitted.map((point) => point.y)
  const bounds = {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
  const extent = bounds.maxX - bounds.minX + (bounds.maxY - bounds.minY)
  return { box, bounds: fitted.length >= 2 && extent > 0 ? bounds : null }
}

function centre(box: Box): Point {
  return { x: box.width / 2, y: box.height / 2 }
}

function isFitted(view: Viewport) {
  return view.zoom === 1 && view.pan.x === 0 && view.pan.y === 0
}

// The fitted positions as the view shows them.
export function viewportPoints(
  fitted: Point[],
  view: Viewport,
  frame: ViewportFrame,
): Point[] {
  if (frame.bounds === null || isFitted(view)) {
    return fitted
  }
  const middle = centre(frame.box)
  return fitted.map((point) => ({
    x: middle.x + (point.x - middle.x) * view.zoom + view.pan.x,
    y: middle.y + (point.y - middle.y) * view.zoom + view.pan.y,
  }))
}

// The zoom kept from the fitted view to the limit, with a step's rounding back onto either end.
function clampZoom(zoom: number) {
  const clamped = Math.min(maxZoom, Math.max(1, zoom))
  if (Math.abs(clamped - 1) < 1e-9) {
    return 1
  }
  return Math.abs(clamped - maxZoom) < 1e-9 ? maxZoom : clamped
}

// The pan along one axis, kept so the segment can't leave the drawing. lo and hi are the segment's ends scaled by the
// zoom, and inner the half of the drawing's length inside its margin, all from the drawing's centre. A segment no
// longer than the room inside the margin stays centred. A longer one can move until an end comes in from the margin by
// as much as the segment is longer than the room, and no further than the drawing's centre, so any part of it can be
// moved out from under the buttons in the drawing's corner.
function clampAxis(pan: number, lo: number, hi: number, inner: number) {
  const over = hi - lo - 2 * inner
  if (over <= 0) {
    return -(lo + hi) / 2
  }
  const slack = Math.min(over, inner)
  return Math.min(-inner - lo + slack, Math.max(inner - hi - slack, pan))
}

// The view kept within its limits: the zoom from the fitted view to 50 times it, and the pan so the segment's bounds
// can't leave the drawing (see clampAxis). At the fitted view there is no pan.
function clampViewport(view: Viewport, frame: ViewportFrame): Viewport {
  const { bounds, box } = frame
  const zoom = clampZoom(view.zoom)
  if (bounds === null || zoom === 1) {
    return fittedViewport
  }
  const middle = centre(box)
  return {
    zoom,
    pan: {
      x: clampAxis(
        view.pan.x,
        (bounds.minX - middle.x) * zoom,
        (bounds.maxX - middle.x) * zoom,
        middle.x - box.margin,
      ),
      y: clampAxis(
        view.pan.y,
        (bounds.minY - middle.y) * zoom,
        (bounds.maxY - middle.y) * zoom,
        middle.y - box.margin,
      ),
    },
  }
}

// The view zoomed by a factor about a point in the drawing's units, which stays where it is unless a limit moves it.
export function zoomAbout(
  view: Viewport,
  frame: ViewportFrame,
  point: Point,
  factor: number,
): Viewport {
  const zoom = clampZoom(view.zoom * factor)
  const scale = zoom / view.zoom
  const middle = centre(frame.box)
  const x = point.x - middle.x
  const y = point.y - middle.y
  return clampViewport(
    {
      zoom,
      pan: { x: x - (x - view.pan.x) * scale, y: y - (y - view.pan.y) * scale },
    },
    frame,
  )
}

// What the buttons do: "Zoom in" and "Zoom out" by a step about the drawing's centre, and "Fit to view".
export function zoomIn(view: Viewport, frame: ViewportFrame) {
  return zoomAbout(view, frame, centre(frame.box), zoomStep)
}

export function zoomOut(view: Viewport, frame: ViewportFrame) {
  return zoomAbout(view, frame, centre(frame.box), 1 / zoomStep)
}

export function fitView() {
  return fittedViewport
}

// Which buttons can act from a view: each is disabled where it would do nothing. stale says whether fitting again
// would change the fitted view itself (see segmentFit), so "Fit to view" can act at it.
export function viewportActions(
  view: Viewport,
  frame: ViewportFrame,
  stale = false,
) {
  const zoomable = frame.bounds !== null
  return {
    zoomIn: zoomable && view.zoom < maxZoom,
    zoomOut: zoomable && view.zoom > 1,
    fit: (zoomable && !isFitted(view)) || stale,
  }
}

// The middle of the bounds, and their larger side, which both scale with the fitted positions.
function measure(bounds: Bounds) {
  return {
    middle: {
      x: (bounds.minX + bounds.maxX) / 2,
      y: (bounds.minY + bounds.maxY) / 2,
    },
    extent: Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY),
  }
}

// A view carried from one frame of the segment to another, as the drawing is resized: the same zoom, and the same
// point of the segment at the drawing's centre, kept within the new frame's limits. That point is found as an offset
// from the bounds' middle, in their larger side.
export function carryViewport(
  view: Viewport,
  from: ViewportFrame,
  to: ViewportFrame,
): Viewport {
  if (from.bounds === null || to.bounds === null) {
    return fittedViewport
  }
  if (from.box.width === to.box.width && from.box.height === to.box.height) {
    return clampViewport(view, to)
  }
  const old = measure(from.bounds)
  const now = measure(to.bounds)
  const oldCentre = centre(from.box)
  const newCentre = centre(to.box)
  const at = (axis: 'x' | 'y') => {
    const shown = oldCentre[axis] - view.pan[axis] / view.zoom
    const offset = (shown - old.middle[axis]) / old.extent
    return (
      (newCentre[axis] - now.middle[axis] - offset * now.extent) * view.zoom
    )
  }
  return clampViewport({ zoom: view.zoom, pan: { x: at('x'), y: at('y') } }, to)
}

// How far the pointer moves with its button down, in pixels on the screen, before a drag starts, so a small slip of the
// hand on a press doesn't move the view.
const dragThreshold = 4

// Whether a drag can pan the view: only once it is zoomed past the fitted view, which doesn't move.
export function canPan(view: Viewport, frame: ViewportFrame) {
  return frame.bounds !== null && view.zoom > 1
}

// The view moved by a distance in the drawing's units, kept so the segment can't leave the drawing.
export function panBy(
  view: Viewport,
  frame: ViewportFrame,
  distance: Point,
): Viewport {
  return clampViewport(
    {
      zoom: view.zoom,
      pan: { x: view.pan.x + distance.x, y: view.pan.y + distance.y },
    },
    frame,
  )
}

// Whether the pointer has moved far enough from where its button went down, both in pixels, to start a drag.
export function pastDragThreshold(from: Point, to: Point) {
  return Math.hypot(to.x - from.x, to.y - from.y) >= dragThreshold
}

// A notch of a mouse wheel, in pixels, and how far it zooms, which is also the most one wheel event can.
const notchPixels = 100
export const notchZoom = 1.2

// How many pixels a wheel's movement is, by its mode: pixels, lines or pages.
const wheelModePixels = [1, notchPixels / 3, 800]

// The zoom factor of a wheel's movement over the segment map: in as the wheel turns up, and out as it turns down, by
// 1.2 for a notch and in proportion for less, no more than a notch at once. A trackpad pinch comes as a wheel with Ctrl,
// in many small movements of 100 times the log of the fingers' spread, so the zoom follows the fingers.
export function wheelZoomFactor(wheel: {
  deltaY: number
  deltaMode: number
  ctrlKey: boolean
}) {
  const pixels = wheel.deltaY * (wheelModePixels[wheel.deltaMode] ?? 1)
  const rate = wheel.ctrlKey
    ? 1 / notchPixels
    : Math.log(notchZoom) / notchPixels
  const most = Math.log(notchZoom)
  return Math.exp(Math.min(most, Math.max(-most, -pixels * rate)))
}

// The view after a two-finger gesture, from the view as it began and where the fingers were then and are now, in the
// drawing's units. The zoom changes by how much further apart the fingers are, and the point of the segment that was
// between them is drawn between them still, so moving them together pans, all kept within the view's limits. Fingers
// that were in one place only pan.
export function twoFingerView(
  view: Viewport,
  frame: ViewportFrame,
  from: [Point, Point],
  to: [Point, Point],
): Viewport {
  const apart = (fingers: [Point, Point]) =>
    Math.hypot(fingers[1].x - fingers[0].x, fingers[1].y - fingers[0].y)
  const between = (fingers: [Point, Point]) => ({
    x: (fingers[0].x + fingers[1].x) / 2,
    y: (fingers[0].y + fingers[1].y) / 2,
  })
  const before = apart(from)
  const zoom = clampZoom(view.zoom * (before > 0 ? apart(to) / before : 1))
  const scale = zoom / view.zoom
  const middle = centre(frame.box)
  const was = between(from)
  const now = between(to)
  return clampViewport(
    {
      zoom,
      pan: {
        x: now.x - middle.x - (was.x - middle.x - view.pan.x) * scale,
        y: now.y - middle.y - (was.y - middle.y - view.pan.y) * scale,
      },
    },
    frame,
  )
}
