import type { DraftShot } from './segmentDraft'

// The line beside a shot's row, joining its two stations. A jump shot's is dashed, so the jumps stand out as the
// surveyor scrolls, and a shot flagged for review keeps its wider, warning-coloured line, dashed too when it's a jump.
export function shotLine({ type, review }: Pick<DraftShot, 'type' | 'review'>) {
  return {
    width: review ? 4 : 2,
    style: type === 'jump' ? 'dashed' : 'solid',
    color: review ? 'warning.main' : 'divider',
  } as const
}
