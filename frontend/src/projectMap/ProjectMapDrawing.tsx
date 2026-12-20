import Box from '@mui/material/Box'
import MapButtons from '../segments/map/MapButtons'
import SegmentMarks from '../segments/map/SegmentMarks'
import type { Point } from '../segments/map/stationPositions'
import type { connectedPoints } from './connectedPoints'
import type { LaidOutSegment } from './groupLayout'
import type { MapStation } from './joinedSegments'
import PointLabel from './PointLabel'
import { useSegmentsDrawing } from './segmentsDrawing'
import StationButtons from './StationButtons'

// How faint a dimmed segment is drawn.
const dimmedOpacity = 0.25

// The project map's drawing, filling its container: every segment laid out, each drawn as a segment map draws it, the
// segments among dimmed faint, each connected point labelled with every station at it, and the zoom buttons in its
// corner (see useSegmentsDrawing). It is an image named "Project map", with a button over each point for the keyboard
// (see StationButtons).
function ProjectMapDrawing({
  laidOut,
  points,
  dimmed,
  onStationClick,
}: {
  laidOut: LaidOutSegment[]
  points: ReturnType<typeof connectedPoints>
  dimmed: Set<number>
  onStationClick: (station: MapStation, at: Point) => void
}) {
  const { boxRef, controls, segments, stations, pointLabels, svg } =
    useSegmentsDrawing(laidOut, points, dimmed, onStationClick)
  return (
    <Box
      ref={boxRef}
      sx={{
        color: 'primary.main',
        lineHeight: 0,
        height: '100%',
        position: 'relative',
        // Clipped, not hidden, so the keyboard's focus on a station past the edge can't scroll the drawing aside.
        overflow: 'clip',
      }}
    >
      <svg
        width="100%"
        height="100%"
        role="img"
        aria-label="Project map"
        {...svg}
      >
        {segments.map(({ key, dimmed: faint, ...marks }) => (
          <g
            key={key}
            opacity={faint ? dimmedOpacity : undefined}
            data-testid={faint ? 'project-map-dimmed-segment' : undefined}
          >
            <SegmentMarks
              {...marks}
              highlightedStation={null}
              highlightedShot={null}
            />
          </g>
        ))}
        {pointLabels.map(({ key, ...label }) => (
          <PointLabel key={key} {...label} />
        ))}
      </svg>
      <StationButtons stations={stations} />
      {controls !== null && <MapButtons controls={controls} />}
    </Box>
  )
}

export default ProjectMapDrawing
