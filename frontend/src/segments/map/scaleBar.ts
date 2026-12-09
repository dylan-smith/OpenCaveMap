import type { UnitSystem } from '../../projects/api'
import { lengthUnit } from '../readings'

// A segment map's scale bar: how long it is drawn, in the box's units, and the length it stands for in words.
export type ScaleBar = { length: number; text: string }

// The longest round length (1, 2 or 5 times a power of ten) that, at the drawing's scale (box units to one unit of the
// readings), is drawn no longer than maxLength. There is none when the scale is 0, as it is with a single station.
export function roundScaleBar(
  scale: number,
  maxLength: number,
  unitSystem: UnitSystem,
): ScaleBar | null {
  if (!(scale > 0)) {
    return null
  }
  const limit = maxLength / scale
  const exponent = Math.floor(Math.log10(limit))
  // Written as decimal text and read back, so 2 × 10⁻¹ is 0.2 and not 0.20000000000000001. The power of ten above
  // comes first in case log10 rounds a little low.
  const lengths = [exponent + 1, exponent].flatMap((power) =>
    [5, 2, 1].map((step) => Number(`${step}e${power}`)),
  )
  const length =
    lengths.find((candidate) => candidate * scale <= maxLength * (1 + 1e-9)) ??
    Number(`1e${exponent - 1}`)
  return {
    length: length * scale,
    text: `${length} ${lengthUnit(unitSystem)}`,
  }
}
