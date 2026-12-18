import Box from '@mui/material/Box'
import SegmentMap from '../map/SegmentMap'
import type { SegmentMapMoves } from '../map/mapPress'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import DenseReadings from './DenseReadings'
import EmptySpaceMenu from './EmptySpaceMenu'
import { draftLineMarkers } from './lineMarkerDraft'
import LineMarkerPanel from './LineMarkerPanel'
import type { MapPopups } from './mapPopups'
import { placingGuideText } from './placingGuideText'
import type { RowFocus } from './rowFocus'
import SegmentButtons from './SegmentButtons'
import { draftReadings } from './segmentDraft'
import type { Draft } from './segmentDraft'
import ShotMenu from './ShotMenu'
import StationMenu from './StationMenu'
import { draftUnsurveyedLines } from './unsurveyedLineDraft'
import UnsurveyedLinePanel from './UnsurveyedLinePanel'

// Map mode: the dense list in a column on the left, which scrolls on its own with the buttons under it, and the segment
// map filling the rest of the width and about the height of the window, with the shots' line markers drawn on it.
// popups are what opens over the segment map (see MapPopups). A click or tap on a shot of the segment map opens its
// menu at the pointer, which can add a line marker there, one on a station opens the station's menu there, which marks
// it as in open water or an end of line, one on a line marker opens the line marker's panel there, as adding one does,
// and one on an unsurveyed line opens its panel there. One on empty space opens a menu there whose "Add unsurveyed
// line" starts placing one, as the segment map's button does. Through moves, a drag that
// starts on a line marker moves it, onto another shot if that is nearer, and one that starts on an unsurveyed line
// moves it by its start or re-aims it by its far end, and one that starts elsewhere pans. A line marker or an
// unsurveyed line wins the pointer over the station or shot under it, and the nearer of the two where they overlap. The
// segment map's "Add unsurveyed line" button places one by eye, adding it to the draft through onUnsurveyedLinePlaced.
// The buttons are outside the dense list, so a click on them doesn't switch to edit mode. onDelete is null for a
// segment that isn't saved yet. Pointing at a station or shot on the dense list or the segment map highlights it on
// both (see useRowFocus), as pointing at a line marker highlights its shot, and one pointed at on the segment map is
// worded beside the pointer. The segment map zooms with its buttons, and is fitted again each time map mode opens. The
// dense list and the segment map are named for the switch from edit mode, which moves each from its place there (see
// switchWithTransition).
function MapMode({
  draft,
  rowFocus,
  popups: {
    shotMenu,
    stationMenu,
    lineMarkerPanel,
    unsurveyedLinePanel,
    emptySpaceMenu,
  },
  moves,
  onUnsurveyedLinePlaced,
  saving,
  deleting,
  saveError,
  deleteError,
  onEdit,
  onSave,
  onDelete,
}: {
  draft: Draft
  rowFocus: RowFocus
  popups: MapPopups
  moves: SegmentMapMoves
  onUnsurveyedLinePlaced: (line: PlacedUnsurveyedLine) => void
  saving: boolean
  deleting: boolean
  saveError: string
  deleteError: string
  onEdit: (field: string | null) => void
  onSave: () => void
  onDelete: (() => void) | null
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        // As wide as the dense list's columns, its padding and border need (see DenseReadings).
        gridTemplateColumns: '300px minmax(0, 1fr)',
        // One row of the grid's height, which the segment map's shape can't stretch.
        gridTemplateRows: 'minmax(0, 1fr)',
        gap: 3,
        // The window less what is above and below: the header (68px), the page's top padding (32px), the link back
        // (37px) and the gap under it (16px), the section's padding (24px) and the heading with its margin (48px), then
        // the section's padding (24px) and the page's bottom padding (32px).
        height: 'calc(100vh - 281px)',
        minHeight: 400,
      }}
    >
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          onSave()
        }}
        sx={{
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          viewTransitionName: 'segment-readings',
        }}
      >
        <Box sx={{ flex: 1, minHeight: 0 }}>
          <DenseReadings draft={draft} rowFocus={rowFocus} onEdit={onEdit} />
        </Box>
        <SegmentButtons
          saving={saving}
          deleting={deleting}
          saveError={saveError}
          deleteError={deleteError}
          onDelete={onDelete}
          compact
        />
      </Box>
      <Box
        sx={{ minWidth: 0, minHeight: 0, viewTransitionName: 'segment-map' }}
      >
        <SegmentMap
          readings={draftReadings(draft)}
          lineMarkers={draftLineMarkers(draft)}
          unsurveyedLines={draftUnsurveyedLines(draft)}
          label={`Segment map of segment ${draft.number}`}
          fill
          highlight={rowFocus.highlight}
          onHover={rowFocus.mapHovered}
          onHoverEnd={rowFocus.hoverEnded}
          tooltip={rowFocus.mapTooltip}
          onStationClick={stationMenu.stationClicked}
          onShotClick={shotMenu.shotClicked}
          onLineMarkerClick={lineMarkerPanel.opened}
          onUnsurveyedLineClick={unsurveyedLinePanel.opened}
          onEmptyClick={emptySpaceMenu.emptyClicked}
          moves={moves}
          unsurveyedLinePlacing={{
            state: emptySpaceMenu.placing,
            placed: onUnsurveyedLinePlaced,
            guideText: (guide) => placingGuideText(guide, draft.unitSystem),
          }}
          zoomable
        />
        <ShotMenu
          menu={shotMenu.menu}
          onChoose={shotMenu.chosen}
          onAddLineMarker={shotMenu.lineMarkerChosen}
          onClose={shotMenu.closed}
        />
        <StationMenu
          menu={stationMenu.menu}
          onChoose={stationMenu.chosen}
          onClose={stationMenu.closed}
        />
        <LineMarkerPanel
          panel={lineMarkerPanel.panel}
          onChange={lineMarkerPanel.changed}
          onRemove={lineMarkerPanel.removed}
          onClose={lineMarkerPanel.closed}
        />
        <UnsurveyedLinePanel
          panel={unsurveyedLinePanel.panel}
          onNoteChange={unsurveyedLinePanel.changed}
          onRemove={unsurveyedLinePanel.removed}
          onClose={unsurveyedLinePanel.closed}
        />
        <EmptySpaceMenu
          menu={emptySpaceMenu.menu}
          onChoose={emptySpaceMenu.placingChosen}
          onClose={emptySpaceMenu.closed}
        />
      </Box>
    </Box>
  )
}

export default MapMode
