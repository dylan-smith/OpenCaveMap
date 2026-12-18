import Box from '@mui/material/Box'
import type { LineMarkerMoves } from '../map/lineMarkerDrag'
import SegmentMap from '../map/SegmentMap'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import DenseReadings from './DenseReadings'
import { draftLineMarkers } from './lineMarkerDraft'
import LineMarkerPanel from './LineMarkerPanel'
import type { LineMarkerPanelState } from './lineMarkerPanelState'
import { placingGuideText } from './placingGuideText'
import type { RowFocus } from './rowFocus'
import SegmentButtons from './SegmentButtons'
import { draftReadings } from './segmentDraft'
import type { Draft } from './segmentDraft'
import ShotMenu from './ShotMenu'
import type { ShotMenuState } from './shotMenuState'
import StationMenu from './StationMenu'
import type { StationMenuState } from './stationMenuState'
import { draftUnsurveyedLines } from './unsurveyedLineDraft'

// Map mode: the dense list in a column on the left, which scrolls on its own with the buttons under it, and the
// segment map filling the rest of the width and about the height of the window, with the shots' line markers drawn on
// it. A click or tap on a shot of the segment map opens its menu at the pointer (see useShotMenu), which can add a
// line marker there, one on a station opens the station's menu there (see useStationMenu), which marks it as in open
// water or an end of line, and one on a line marker opens the line marker's panel there (see useLineMarkerPanel), as
// adding one does. One on empty space does nothing. A drag that starts on a line marker moves it, onto another shot if
// that is nearer, through lineMarkerMoves, and one that starts elsewhere pans. A line marker wins the pointer over the
// station or shot under it. The segment map's "Add unsurveyed line" button places one by eye, adding it to the draft
// through onUnsurveyedLinePlaced. The buttons are outside the dense list, so a click on them doesn't switch to edit
// mode. onDelete is null for a segment that isn't saved yet. Pointing at a station or shot on the dense list or the
// segment map highlights it on both (see useRowFocus), as pointing at a line marker highlights its shot, and one
// pointed at on the segment map is worded beside the pointer. The segment map zooms with its buttons, and is fitted
// again each time map mode opens. The dense list and the segment map are named for the switch from edit mode, which
// moves each from its place there (see switchWithTransition).
function MapMode({
  draft,
  rowFocus,
  shotMenu,
  stationMenu,
  lineMarkerPanel,
  lineMarkerMoves,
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
  shotMenu: ShotMenuState
  stationMenu: StationMenuState
  lineMarkerPanel: LineMarkerPanelState
  lineMarkerMoves: LineMarkerMoves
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
          lineMarkerMoves={lineMarkerMoves}
          unsurveyedLinePlacing={{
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
      </Box>
    </Box>
  )
}

export default MapMode
