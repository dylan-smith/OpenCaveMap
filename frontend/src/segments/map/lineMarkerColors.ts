import type { LineMarkerColor } from '../api'

// How a segment map paints a line marker of each color: filled with the color, and outlined in black or white,
// whichever stands out against it, so a white or black line marker shows on any background.
export const lineMarkerColors: Record<
  LineMarkerColor,
  { fill: string; outline: string }
> = {
  white: { fill: '#ffffff', outline: '#000000' },
  yellow: { fill: '#fdd835', outline: '#000000' },
  orange: { fill: '#fb8c00', outline: '#000000' },
  red: { fill: '#e53935', outline: '#ffffff' },
  pink: { fill: '#f06292', outline: '#000000' },
  green: { fill: '#43a047', outline: '#ffffff' },
  blue: { fill: '#1e88e5', outline: '#ffffff' },
  black: { fill: '#000000', outline: '#ffffff' },
}
