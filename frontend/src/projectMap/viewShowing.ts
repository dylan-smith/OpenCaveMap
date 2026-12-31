import { panBy, viewportPoints, zoomAbout } from '../segments/map/viewport'
import type { Viewport, ViewportFrame } from '../segments/map/viewport'
import type { Point } from '../segments/map/stationPositions'

// How far past the drawing's margin, in its units, a point still counts as inside it, so one that a fit puts on the
// margin isn't outside by rounding.
const rounding = 1e-6

// The view moved to show every one of the points, a station's or both ends of a shot, given where they are fitted. A
// view that already draws them all inside the drawing's margin, or is given none, stays as it is. Any other pans to put their middle at
// the drawing's centre, at the same zoom unless they are too far apart to fit, when it first zooms out until they do.
export function viewShowing(
  view: Viewport,
  frame: ViewportFrame,
  points: Point[],
): Viewport {
  const { width, height, margin } = frame.box
  const inside = (at: number, length: number) =>
    at >= margin - rounding && at <= length - margin + rounding
  const drawn = viewportPoints(points, view, frame)
  if (drawn.every(({ x, y }) => inside(x, width) && inside(y, height))) {
    return view
  }

  const centre = { x: width / 2, y: height / 2 }
  const { size } = extent(drawn)
  const zoomed = zoomAbout(
    view,
    frame,
    centre,
    Math.min(1, (width - 2 * margin) / size.x, (height - 2 * margin) / size.y),
  )
  const { middle } = extent(viewportPoints(points, zoomed, frame))
  return panBy(zoomed, frame, {
    x: centre.x - middle.x,
    y: centre.y - middle.y,
  })
}

// The middle of the points and how far apart they are, along each axis.
function extent(points: Point[]) {
  const along = (axis: 'x' | 'y') => {
    const values = points.map((point) => point[axis])
    const [min, max] = [Math.min(...values), Math.max(...values)]
    return { middle: (min + max) / 2, size: max - min }
  }
  const [x, y] = [along('x'), along('y')]
  return {
    middle: { x: x.middle, y: y.middle },
    size: { x: x.size, y: y.size },
  }
}
