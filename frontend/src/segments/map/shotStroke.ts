import type { ShotType } from '../api'

// The dashes a shot's line is drawn with, as an SVG stroke-dasharray, for a line of the given width: a jump shot is
// dashed, so it can be told from line left in the cave, and a permanent shot is solid, with none. The dashes scale with
// the width, so a highlighted shot keeps the same pattern. The round caps lengthen each dash by the width, so dashes
// and gaps are drawn the same length, and the gaps still show on a thumbnail.
export function shotDashes(type: ShotType, width: number): string | undefined {
  return type === 'jump' ? `${width * 3} ${width * 5}` : undefined
}
