import Box from '@mui/material/Box'
import SegmentMap from '../map/SegmentMap'
import type { ArrowMoves } from '../map/arrowDrag'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import type { UnsurveyedLineMoves } from '../map/unsurveyedLineDrag'
import ArrowPanel from './ArrowPanel'
import type { ArrowPanelState } from './arrowPanelState'
import DenseReadings from './DenseReadings'
import { draftLineMarkers } from './lineMarkerDraft'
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
import UnsurveyedLinePanel from './UnsurveyedLinePanel'
import type { UnsurveyedLinePanelState } from './unsurveyedLinePanelState'

// Map mode: the dense list in a column on the left, which scrolls on its own with the buttons under it, and the
// segment map filling the rest of the width and about the height of the window, with the shots' arrows drawn on it. A
// click or tap on a shot of the segment map opens its menu at the pointer (see useShotMenu), which can add an arrow
// there, one on a station opens the station's menu there (see useStationMenu), which marks it as in open water, and one
// on an arrow opens the arrow's panel there (see useArrowPanel), as adding one does, and one on an unsurveyed line opens
// its panel there (see useUnsurveyedLinePanel). One on empty space does nothing. A drag that starts on an arrow moves
// it, onto another shot if that is nearer, through arrowMoves, one that starts on an unsurveyed line's start moves it
// beside the nearest point of the surveyed line, and one on its far end re-aims it, through unsurveyedLineMoves, and
// one that starts elsewhere pans. An arrow or an
// unsurveyed line wins the pointer over the station or shot under it, and the nearer of the two where they overlap. The segment map's "Add unsurveyed line"
// button places one by eye, adding it to the draft through onUnsurveyedLinePlaced. The buttons are outside
// the dense list, so a click on them doesn't switch to edit mode. onDelete is null for a segment that isn't saved yet.
// Pointing at a station or shot on the dense list or the segment map highlights it on both (see useRowFocus), as
// pointing at an arrow highlights its shot, and one pointed at on the segment map is worded beside the pointer. The
// segment map zooms with its buttons, and is fitted again each time map mode opens. The dense list and the segment map
// are named for the switch from edit mode, which moves each from its place there (see switchWithTransition).
function MapMode({
  draft,
  rowFocus,
  shotMenu,
  stationMenu,
  arrowPanel,
  unsurveyedLinePanel,
  arrowMoves,
  unsurveyedLineMoves,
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
  arrowPanel: ArrowPanelState
  unsurveyedLinePanel: UnsurveyedLinePanelState
  arrowMoves: ArrowMoves
  unsurveyedLineMoves: UnsurveyedLineMoves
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
          onArrowClick={arrowPanel.opened}
          onUnsurveyedLineClick={unsurveyedLinePanel.opened}
          arrowMoves={arrowMoves}
          unsurveyedLineMoves={unsurveyedLineMoves}
          unsurveyedLinePlacing={{
            placed: onUnsurveyedLinePlaced,
            guideText: (guide) => placingGuideText(guide, draft.unitSystem),
          }}
          zoomable
        />
        <ShotMenu
          menu={shotMenu.menu}
          onChoose={shotMenu.chosen}
          onAddArrow={shotMenu.arrowChosen}
          onClose={shotMenu.closed}
        />
        <StationMenu
          menu={stationMenu.menu}
          onChoose={stationMenu.chosen}
          onClose={stationMenu.closed}
        />
        <ArrowPanel
          panel={arrowPanel.panel}
          onChange={arrowPanel.changed}
          onRemove={arrowPanel.removed}
          onClose={arrowPanel.closed}
        />
        <UnsurveyedLinePanel
          panel={unsurveyedLinePanel.panel}
          onNoteChange={unsurveyedLinePanel.noteChanged}
          onRemove={unsurveyedLinePanel.removed}
          onClose={unsurveyedLinePanel.closed}
        />
      </Box>
    </Box>
  )
}

export default MapMode
