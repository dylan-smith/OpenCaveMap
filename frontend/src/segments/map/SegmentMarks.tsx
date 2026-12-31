import type { ComponentProps } from 'react'
import SegmentLines from './SegmentLines'
import SegmentStations from './SegmentStations'

// A segment map draws every one of its stations itself.
const noStationsElsewhere = new Set<number>()

// One segment's marks, drawn at the points given in the drawing's own units, where points[i] is station i's and
// readings.shots[i] runs from points[i] to points[i + 1]: open water discs under everything, then the shots, dashed for
// a jump shot, the unsurveyed line stubs, the stations, each a dot or an end-of-line bar across its shot, their labels,
// the line markers, each in its own color, and, for a highlighted shot, rings at its ends. labels, unsurveyedLines and
// lineMarkers are already placed at the same points (see placedStationLabels, placedUnsurveyedLines and
// placedLineMarkers), and one on a shot that isn't drawn isn't given. highlightedStation and highlightedShot pick out
// one by its position along the segment, and one that isn't drawn picks out nothing. These are SVG children with no
// viewport, pointer or border of their own, so a drawing may hold the marks of several segments. One that
// draws every segment's stations over every segment's lines, or a point several segments share only once, draws the two
// parts itself (see SegmentLines and SegmentStations). All but the open water discs and the line markers are drawn in
// currentColor, so the caller sets their color, and a highlighted mark, which has data-highlighted, is drawn larger or
// wider but in the same color unless the caller colors [data-highlighted] too, as SegmentMap's container does with
// color: 'primary.main' and its '& [data-highlighted]' rule.
function SegmentMarks(
  marks: Omit<
    ComponentProps<typeof SegmentLines> &
      ComponentProps<typeof SegmentStations>,
    'drawnElsewhere'
  >,
) {
  return (
    <>
      <SegmentLines {...marks} drawnElsewhere={noStationsElsewhere} />
      <SegmentStations {...marks} drawnElsewhere={noStationsElsewhere} />
    </>
  )
}

export default SegmentMarks
