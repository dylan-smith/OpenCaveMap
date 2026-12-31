import type { SegmentMapHighlight } from './SegmentMap'

// The station and the shot SegmentMarks picks out for a highlight, each null where the highlight isn't one.
export function highlightedMarks(highlight: SegmentMapHighlight | undefined) {
  return {
    highlightedStation:
      highlight && 'station' in highlight ? highlight.station : null,
    highlightedShot: highlight && 'shot' in highlight ? highlight.shot : null,
  }
}
