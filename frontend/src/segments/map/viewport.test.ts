import { describe, expect, it } from 'vitest'
import type { Box } from './fitToBox'
import {
  canPan,
  carryViewport,
  fittedViewport,
  fitView,
  panBy,
  pastDragThreshold,
  twoFingerView,
  viewportFrame,
  viewportActions,
  viewportPoints,
  wheelZoomFactor,
  zoomAbout,
  zoomIn,
  zoomOut,
} from './viewport'
import type { Viewport } from './viewport'
import type { Point } from './stationPositions'

// 200 wide and 100 high, with 10 kept clear at each edge, centred on (100, 50). A segment 9 wide and 2 high fits it at
// 20 to a unit, from (10, 30) to (190, 70): its width fills the drawing, and its height has 20 to spare above and below.
const box: Box = { width: 200, height: 100, margin: 10 }
const fitted: Point[] = [
  { x: 10, y: 70 },
  { x: 190, y: 70 },
  { x: 190, y: 30 },
]
const frame = viewportFrame(fitted, box)

// The same segment in a drawing twice the size inside its margin, 380 by 180, at 40 to a unit, centred on (190, 90).
const larger = viewportFrame(
  [
    { x: 10, y: 130 },
    { x: 370, y: 130 },
    { x: 370, y: 50 },
  ],
  { width: 380, height: 180, margin: 10 },
)

// The same segment in a square drawing, at the same 20 to a unit, with 50 to spare above and below.
const square = viewportFrame(
  [
    { x: 10, y: 120 },
    { x: 190, y: 120 },
    { x: 190, y: 80 },
  ],
  { width: 200, height: 200, margin: 10 },
)

// A single station, and two in one place: nothing to zoom into.
const noExtent = [
  viewportFrame([{ x: 100, y: 50 }], box),
  viewportFrame(
    [
      { x: 100, y: 50 },
      { x: 100, y: 50 },
    ],
    box,
  ),
]

function view(zoom: number, x = 0, y = 0): Viewport {
  return { zoom, pan: { x, y } }
}

// A view rounded to a part in a billion, with no negative zero, so rounding, and a zero's sign, don't count.
function rounded({ zoom, pan }: Viewport): Viewport {
  const round = (value: number) => Math.round(value * 1e9) / 1e9 + 0
  return { zoom: round(zoom), pan: { x: round(pan.x), y: round(pan.y) } }
}

describe('viewportPoints', () => {
  it.each<[string, Viewport, Point[]]>([
    ['leaves the fitted view as fitted', fittedViewport, fitted],
    [
      'scales about the drawing’s centre',
      view(1.5),
      [
        { x: -35, y: 80 },
        { x: 235, y: 80 },
        { x: 235, y: 20 },
      ],
    ],
    [
      'then moves by the pan',
      view(1.5, 10, -5),
      [
        { x: -25, y: 75 },
        { x: 245, y: 75 },
        { x: 245, y: 15 },
      ],
    ],
  ])('%s', (_, shown, expected) => {
    expect(viewportPoints(fitted, shown, frame)).toEqual(expected)
  })

  it.each(noExtent)('leaves a segment with nothing to zoom fitted', (flat) => {
    expect(viewportPoints([{ x: 100, y: 50 }], view(4, 10, 10), flat)).toEqual([
      { x: 100, y: 50 },
    ])
  })
})

describe('zoomAbout', () => {
  it.each<[string, Viewport, Point, number, Viewport]>([
    ['about the centre', fittedViewport, { x: 100, y: 50 }, 1.5, view(1.5)],
    // (145, 60) is 45 right of the centre and 10 below it: 4 times that is 135 and 40 off, so the pan takes back 135 and 30.
    [
      'keeping the point zoomed about where it is',
      fittedViewport,
      { x: 145, y: 60 },
      4,
      view(4, -135, -30),
    ],
    [
      'from a zoomed view',
      view(2, -45, -10),
      { x: 100, y: 50 },
      2,
      view(4, -90, -20),
    ],
    [
      'no further out than the fitted view',
      view(2, -45, -10),
      { x: 145, y: 60 },
      0.25,
      fittedViewport,
    ],
    [
      'no further in than 50 times it',
      view(40),
      { x: 100, y: 50 },
      1.5,
      view(50),
    ],
    // Zoomed 2 times about (190, 70), the segment's right edge stays at the drawing's, but its height, 80, is no more
    // than the 80 there is room for, so it stays centred up and down.
    [
      'and then clamps the pan',
      fittedViewport,
      { x: 190, y: 70 },
      2,
      view(2, -90, 0),
    ],
  ])('zooms %s', (_, from, point, factor, expected) => {
    expect(rounded(zoomAbout(from, frame, point, factor))).toEqual(expected)
  })

  it.each(noExtent)('leaves a segment with nothing to zoom fitted', (flat) => {
    expect(zoomAbout(fittedViewport, flat, { x: 100, y: 50 }, 2)).toEqual(
      fittedViewport,
    )
  })
})

// At zoom 2 the segment is 360 by 80 against the 180 by 80 there is room for: it can move 180 either way across, until
// an end is at the drawing's centre, and none up or down. At zoom 4 it is 720 by 160: 360 across and 80 up or down.
describe('the pan', () => {
  it.each<[string, Viewport, Viewport]>([
    ['is none at the fitted view', view(1, 30, 5), fittedViewport],
    ['stops at the segment’s left edge', view(2, 200, 0), view(2, 180, 0)],
    ['stops at the segment’s right edge', view(2, -200, 0), view(2, -180, 0)],
    ['stops at the segment’s top edge', view(4, 0, 100), view(4, 0, 80)],
    ['stops at the segment’s bottom edge', view(4, 0, -100), view(4, 0, -80)],
    // At zoom 1.2 the segment is 216 wide, 36 more than the room: an end reaches the margin at 18, and comes in 36 more.
    [
      'brings an end in by no more than the segment is longer than the room',
      view(1.2, 100, 0),
      view(1.2, 54, 0),
    ],
    [
      'keeps a segment smaller than the drawing centred',
      view(1.5, 0, 10),
      view(1.5),
    ],
    ['is kept within the limits', view(4, -135, -30), view(4, -135, -30)],
  ])('%s', (_, from, expected) => {
    // A zoom about the centre by 1 changes nothing but what the limits take away.
    expect(rounded(zoomAbout(from, frame, { x: 100, y: 50 }, 1))).toEqual(
      expected,
    )
  })
})

describe('the buttons', () => {
  it.each<[string, Viewport, Viewport]>([
    ['zoom in by 1.5', fittedViewport, view(1.5)],
    ['zoom in about the centre', view(2, -45, -10), view(3, -67.5, -15)],
    ['zoom in no further than 50', view(50), view(50)],
  ])('%s', (_, from, expected) => {
    expect(rounded(zoomIn(from, frame))).toEqual(expected)
  })

  it.each<[string, Viewport, Viewport]>([
    ['zoom out by 1.5, back to the fitted view', view(1.5), fittedViewport],
    // At zoom 2 the segment's height leaves no room to move up or down.
    ['zoom out about the centre', view(3, -67.5, -15), view(2, -45, 0)],
    [
      'zoom out no further than the fitted view',
      fittedViewport,
      fittedViewport,
    ],
  ])('%s', (_, from, expected) => {
    expect(rounded(zoomOut(from, frame))).toEqual(expected)
  })

  it('add up, three presses zooming in 1.5³ times', () => {
    expect(
      rounded(zoomIn(zoomIn(zoomIn(fittedViewport, frame), frame), frame)),
    ).toEqual(view(3.375))
  })

  it('fit to view, from any view', () => {
    expect(fitView()).toEqual(fittedViewport)
  })

  it.each<[string, Viewport, ReturnType<typeof viewportActions>]>([
    [
      'only zoom in at the fitted view',
      fittedViewport,
      { zoomIn: true, zoomOut: false, fit: false },
    ],
    [
      'all between the limits',
      view(3, -67.5, -15),
      { zoomIn: true, zoomOut: true, fit: true },
    ],
    [
      'all but zoom in at the limit',
      view(50),
      { zoomIn: false, zoomOut: true, fit: true },
    ],
  ])('can act: %s', (_, from, expected) => {
    expect(viewportActions(from, frame)).toEqual(expected)
  })

  it.each<[string, Point[]]>([
    [
      'north-south',
      [
        { x: 100, y: 90 },
        { x: 100, y: 10 },
      ],
    ],
    [
      'east-west',
      [
        { x: 10, y: 50 },
        { x: 190, y: 50 },
      ],
    ],
  ])('can zoom in on a straight line %s', (_, line) => {
    const lineFrame = viewportFrame(line, box)
    expect(lineFrame.bounds).not.toBeNull()
    expect(viewportActions(fittedViewport, lineFrame).zoomIn).toBe(true)
  })

  it('can fit at the fitted view when the fit is stale', () => {
    expect(viewportActions(fittedViewport, frame, true).fit).toBe(true)
  })

  it.each(noExtent)('can do nothing with nothing to zoom', (flat) => {
    expect(viewportActions(fittedViewport, flat)).toEqual({
      zoomIn: false,
      zoomOut: false,
      fit: false,
    })
  })
})

describe('carryViewport', () => {
  it.each<[string, Viewport, Viewport]>([
    ['keeps the fitted view', fittedViewport, fittedViewport],
    // The centre is shown 33.75 right of the segment's middle and 7.5 below, a 20 to a unit: twice that at 40.
    [
      'keeps the zoom and the centre at another size',
      view(4, -135, -30),
      view(4, -270, -60),
    ],
  ])('%s', (_, from, expected) => {
    expect(rounded(carryViewport(from, frame, larger))).toEqual(expected)
  })

  it('keeps a view to a drawing of the same size', () => {
    expect(rounded(carryViewport(view(4, -135, -30), frame, frame))).toEqual(
      view(4, -135, -30),
    )
  })

  it('clamps the view again at the new size', () => {
    expect(rounded(carryViewport(view(4, 0, -30), frame, square))).toEqual(
      view(4),
    )
  })

  it.each(noExtent)('fits a segment with nothing to zoom', (flat) => {
    expect(carryViewport(view(4, -135, -30), frame, flat)).toEqual(
      fittedViewport,
    )
  })
})

// As for "the pan" above: at zoom 2 the segment can move 180 either way across and none up or down, and at zoom 4 360
// across and 80 up or down.
describe('panBy', () => {
  it.each<[string, Viewport, Point, Viewport]>([
    [
      'moves by the distance',
      view(4, -135, -30),
      { x: 20, y: 10 },
      view(4, -115, -20),
    ],
    [
      'stops at the segment’s left edge',
      view(2, 150, 0),
      { x: 60, y: 0 },
      view(2, 180, 0),
    ],
    [
      'stops at the segment’s right edge',
      view(2, -150, 0),
      { x: -60, y: 0 },
      view(2, -180, 0),
    ],
    [
      'stops at the segment’s top edge',
      view(4, 0, 70),
      { x: 0, y: 20 },
      view(4, 0, 80),
    ],
    [
      'stops at the segment’s bottom edge',
      view(4, 0, -70),
      { x: 0, y: -20 },
      view(4, 0, -80),
    ],
    [
      'moves across only, where the height fits',
      view(2),
      { x: 30, y: 25 },
      view(2, 30, 0),
    ],
    [
      'keeps a segment smaller than the drawing centred',
      view(1.5),
      { x: 0, y: 10 },
      view(1.5),
    ],
    [
      'leaves the fitted view where it is',
      fittedViewport,
      { x: 30, y: 5 },
      fittedViewport,
    ],
  ])('%s', (_, from, distance, expected) => {
    expect(rounded(panBy(from, frame, distance))).toEqual(expected)
  })

  it.each(noExtent)('leaves a segment with nothing to zoom fitted', (flat) => {
    expect(panBy(fittedViewport, flat, { x: 30, y: 5 })).toEqual(fittedViewport)
  })
})

describe('canPan', () => {
  it.each<[string, Viewport, boolean]>([
    ['not at the fitted view', fittedViewport, false],
    ['once zoomed past it', view(1.5), true],
  ])('%s', (_, from, expected) => {
    expect(canPan(from, frame)).toBe(expected)
  })

  it.each(noExtent)('not with nothing to zoom', (flat) => {
    expect(canPan(view(4), flat)).toBe(false)
  })
})

// A drag starts once the pointer is 4 pixels from where its button went down, in any direction.
describe('pastDragThreshold', () => {
  it.each<[string, Point, boolean]>([
    ['not where it went down', { x: 100, y: 100 }, false],
    ['not 3 pixels across', { x: 103, y: 100 }, false],
    ['not 3 across and 2 down, under 4 away', { x: 103, y: 102 }, false],
    ['4 pixels across', { x: 104, y: 100 }, true],
    ['4 pixels up', { x: 100, y: 96 }, true],
    ['3 back and 3 down, over 4 away', { x: 97, y: 103 }, true],
  ])('%s', (_, to, expected) => {
    expect(pastDragThreshold({ x: 100, y: 100 }, to)).toBe(expected)
  })
})

// A wheel's movement: down the page is positive, in pixels, lines or pages by its mode, and a trackpad pinch comes with
// Ctrl. A notch of a mouse wheel is 100 pixels, or 3 lines, and a pinch is many small movements, each as far as the
// fingers moved.
describe('wheelZoomFactor', () => {
  const pixels = 0
  const lines = 1
  const pages = 2
  it.each<[string, number, number, boolean, number]>([
    ['zooms in a notch by 1.2 as the wheel turns up', -100, pixels, false, 1.2],
    ['zooms out a notch by 1.2 as it turns down', 100, pixels, false, 1 / 1.2],
    ['zooms a notch counted in lines as one in pixels', -3, lines, false, 1.2],
    ['zooms half a notch by half as much', -50, pixels, false, Math.sqrt(1.2)],
    ['zooms no more than a notch at once', -500, pixels, false, 1.2],
    ['zooms a page no more than a notch', 1, pages, false, 1 / 1.2],
    ['zooms a notch with Ctrl as without it', -100, pixels, true, 1.2],
    // A pinch's movement is 100 times the log of the fingers' spread, so the zoom follows them.
    ['follows a small pinch outward', -10, pixels, true, Math.exp(0.1)],
    ['follows a small pinch inward', 10, pixels, true, Math.exp(-0.1)],
    ['zooms nothing on a wheel that moves only across', 0, pixels, false, 1],
  ])('%s', (_, deltaY, deltaMode, ctrlKey, expected) => {
    expect(wheelZoomFactor({ deltaY, deltaMode, ctrlKey })).toBeCloseTo(
      expected,
      9,
    )
  })
})

// Two fingers, as where they were and where they are. As for "the pan" above: at zoom 2 the segment can move 180 either
// way across and none up or down, at zoom 4 360 across and 80 up or down, and at zoom 50 4500 across and 1000 up or down.
describe('twoFingerView', () => {
  it.each<[string, Viewport, [Point, Point], [Point, Point], Viewport]>([
    // The fingers spread from 10 apart to 40, either side of (145, 60), as zooming 4 times about it does.
    [
      'zooms in as the fingers spread, keeping the point between them there',
      fittedViewport,
      [
        { x: 140, y: 60 },
        { x: 150, y: 60 },
      ],
      [
        { x: 125, y: 60 },
        { x: 165, y: 60 },
      ],
      view(4, -135, -30),
    ],
    // Half the zoom about (145, 60) takes the pan to -45 and -10, and at zoom 2 the height fits, so it is centred.
    [
      'zooms out as the fingers pinch',
      view(4, -135, -30),
      [
        { x: 125, y: 60 },
        { x: 165, y: 60 },
      ],
      [
        { x: 135, y: 60 },
        { x: 155, y: 60 },
      ],
      view(2, -45, 0),
    ],
    [
      'pans as the fingers move together, as far as they move',
      view(4, -135, -30),
      [
        { x: 125, y: 60 },
        { x: 165, y: 60 },
      ],
      [
        { x: 145, y: 70 },
        { x: 185, y: 70 },
      ],
      view(4, -115, -20),
    ],
    // The point that was at (145, 60) is drawn at (155, 70), between the fingers where they are.
    [
      'zooms and pans in one gesture',
      fittedViewport,
      [
        { x: 140, y: 60 },
        { x: 150, y: 60 },
      ],
      [
        { x: 135, y: 70 },
        { x: 175, y: 70 },
      ],
      view(4, -125, -20),
    ],
    [
      'stops at 50 times the fitted view',
      view(4, -135, -30),
      [
        { x: 140, y: 60 },
        { x: 150, y: 60 },
      ],
      [
        { x: 45, y: 60 },
        { x: 245, y: 60 },
      ],
      view(50, -2205, -490),
    ],
    [
      'stops at the fitted view',
      view(2, -45, 0),
      [
        { x: 125, y: 50 },
        { x: 165, y: 50 },
      ],
      [
        { x: 140, y: 50 },
        { x: 150, y: 50 },
      ],
      fittedViewport,
    ],
    [
      'stops at the segment’s left edge',
      view(2, -45, 0),
      [
        { x: 130, y: 50 },
        { x: 160, y: 50 },
      ],
      [
        { x: 430, y: 50 },
        { x: 460, y: 50 },
      ],
      view(2, 180, 0),
    ],
    [
      'only pans from fingers that were in one place',
      view(2, -45, 0),
      [
        { x: 145, y: 50 },
        { x: 145, y: 50 },
      ],
      [
        { x: 135, y: 50 },
        { x: 175, y: 50 },
      ],
      view(2, -35, 0),
    ],
    [
      'zooms out to the fitted view as the fingers meet',
      view(2, -45, 0),
      [
        { x: 130, y: 50 },
        { x: 160, y: 50 },
      ],
      [
        { x: 145, y: 50 },
        { x: 145, y: 50 },
      ],
      fittedViewport,
    ],
  ])('%s', (_, from, before, after, expected) => {
    expect(rounded(twoFingerView(from, frame, before, after))).toEqual(expected)
  })

  it.each(noExtent)('leaves a segment with nothing to zoom fitted', (flat) => {
    expect(
      twoFingerView(
        fittedViewport,
        flat,
        [
          { x: 140, y: 60 },
          { x: 150, y: 60 },
        ],
        [
          { x: 125, y: 60 },
          { x: 165, y: 60 },
        ],
      ),
    ).toEqual(fittedViewport)
  })
})
