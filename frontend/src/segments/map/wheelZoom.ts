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
