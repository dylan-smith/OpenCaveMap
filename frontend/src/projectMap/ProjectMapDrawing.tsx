import Box from '@mui/material/Box'
import MapButtons from '../segments/map/MapButtons'
import SegmentMarks from '../segments/map/SegmentMarks'
import type { Point } from '../segments/map/stationPositions'
import type { ConnectedSpots } from './connectedSpots'
import type { LaidOutSegment } from './groupLayout'
import type { SegmentStation } from './segmentStation'
import { useSegmentsDrawing } from './segmentsDrawing'
import SpotLabel from './SpotLabel'
import StationButtons from './StationButtons'

// How faint a dimmed segment is drawn.
const dimmedOpacity = 0.25

// The project map's drawing, filling its container: every segment laid out, each drawn as a segment map draws it, the
// segments among dimmed faint, each connected spot labelled with every station at it, and the zoom buttons in its
// corner (see useSegmentsDrawing). It is an image named "Project map", with a button over each spot for the keyboard
// (see StationButtons).
function ProjectMapDrawing({
  laidOut,
  spots,
  dimmed,
  onStationClick,
}: {
  laidOut: LaidOutSegment[]
  spots: ConnectedSpots
  dimmed: Set<number>
  onStationClick: (station: SegmentStation, at: Point) => void
}) {
  const { boxRef, controls, segments, stations, spotLabels, svg } =
    useSegmentsDrawing(laidOut, spots, dimmed, onStationClick)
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
        {spotLabels.map(({ key, ...label }) => (
          <SpotLabel key={key} {...label} />
        ))}
      </svg>
      <StationButtons stations={stations} />
      {controls !== null && <MapButtons controls={controls} />}
    </Box>
  )
}

export default ProjectMapDrawing
