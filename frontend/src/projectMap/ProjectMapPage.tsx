import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Typography from '@mui/material/Typography'
import { Link, useParams } from 'react-router'
import NotFoundPage from '../NotFoundPage'
import { parseId } from '../parseId'
import { projectNotFoundMessage } from '../projects/projectNotFound'
import EmptySpaceMenu from '../segments/entry/EmptySpaceMenu'
import LineMarkerPanel from '../segments/entry/LineMarkerPanel'
import MapLayout from '../segments/entry/MapLayout'
import ShotMenu from '../segments/entry/ShotMenu'
import UnsurveyedLinePanel from '../segments/entry/UnsurveyedLinePanel'
import DepthDifferenceDialog from './DepthDifferenceDialog'
import MapMessages from './MapMessages'
import ProjectMapDrawing from './ProjectMapDrawing'
import { useProjectMapScreen } from './projectMapScreen'
import ProjectMapStationMenu from './ProjectMapStationMenu'
import SelectedSegment from './SelectedSegment'

// The project map of one project, laid out as map mode is (see MapLayout): a column with the link back to the project
// and the heading, and one segment's readings to read (see SelectedSegment), and the drawing of every segment filling
// the rest (see ProjectMapDrawing). A phone-width screen has no list, only the drawing below the link and the heading.
// Pointing at a row of the list or at something on the drawing highlights it on both, with a tooltip on the drawing
// (see useMapFocus), and a click on a row moves the drawing to show its station or shot (see ProjectMapView). A click
// or tap on a station, or Enter on its button, opens its menu there, which marks it, and from which "Connect to…"
// connects it to a station of another segment, with the guide over the drawing (see MapMessages), asking first when
// the stations' depths differ by more than 1 m (see DepthDifferenceDialog). One on a shot opens a segment map's menu
// for it, and one on a line marker, or adding one, its panel (see useShotEditing). A line marker can be dragged onto
// a shot of any segment, and an unsurveyed line moved off one or re-aimed (see useItemDragging). One on an unsurveyed
// line opens its panel (see useUnsurveyedLineEditing), and one on empty space a menu that starts placing a new one by
// eye, as the drawing's "Add unsurveyed line" button does (see useUnsurveyedLineAdding). Each change is saved as it is
// made, and one that fails is taken back, with a message over the drawing.
function ProjectMap({ projectId }: { projectId: number }) {
  const {
    loading,
    notFound,
    loadError,
    changeError,
    changeErrorDismissed,
    loaded,
    selection,
    segmentSelected,
    focus,
    viewRef,
    rowClicked,
    laidOut,
    spots,
    connecting,
    menu,
    stationClicked,
    menuChosen,
    menuClosed,
    itemClicked,
    moves,
    shotEditing,
    unsurveyedLineEditing,
    adding,
  } = useProjectMapScreen(projectId)

  if (notFound) {
    return <NotFoundPage message={projectNotFoundMessage} />
  }

  return (
    <MapLayout
      titleLine={
        <>
          <Button component={Link} to={`/projects/${projectId}`}>
            ← Back to project
          </Button>
          <Typography variant="h6" component="h2" noWrap>
            Project map
          </Typography>
        </>
      }
      column={
        selection && (
          <SelectedSegment
            {...selection}
            rowFocus={focus.rowFocus}
            onSelect={segmentSelected}
            onRowClick={rowClicked}
          />
        )
      }
      columnHiddenOnPhone
    >
      <Box sx={{ minWidth: 0, minHeight: 0, position: 'relative' }}>
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress aria-label="Loading" />
          </Box>
        )}
        {loadError && (
          <Alert severity="error" sx={{ m: 2 }}>
            {loadError}
          </Alert>
        )}
        {loaded &&
          (laidOut.length === 0 ? (
            <Typography sx={{ p: 2 }}>
              There's nothing to draw yet. Add a segment to the project and it
              will be drawn here.
            </Typography>
          ) : (
            <ProjectMapDrawing
              laidOut={laidOut}
              spots={spots}
              dimmed={connecting.dimmed}
              highlights={focus.highlights}
              tooltip={focus.tooltip}
              viewRef={viewRef}
              onTargetHover={focus.targetHovered}
              onHoverEnd={focus.hoverEnded}
              onStationClick={stationClicked}
              onItemClick={itemClicked}
              onEmptyClick={adding.emptyClicked}
              moves={moves}
              unsurveyedLinePlacing={adding.placing}
            />
          ))}
        <MapMessages
          guideText={connecting.guideText}
          errorMessage={changeError}
          onCancel={connecting.cancelled}
          onDismiss={changeErrorDismissed}
        />
        <DepthDifferenceDialog
          question={connecting.depthQuestion}
          onContinue={connecting.continued}
          onCancel={connecting.cancelled}
        />
        <ProjectMapStationMenu
          menu={menu}
          onClose={menuClosed}
          onAction={menuChosen}
        />
        <ShotMenu
          menu={shotEditing.menu}
          onChoose={shotEditing.typeChosen}
          onAddLineMarker={shotEditing.lineMarkerChosen}
          onClose={menuClosed}
        />
        <LineMarkerPanel
          panel={shotEditing.panel}
          onChange={shotEditing.changed}
          onRemove={shotEditing.removed}
          onClose={shotEditing.closed}
        />
        <UnsurveyedLinePanel
          panel={unsurveyedLineEditing.panel}
          onNoteChange={unsurveyedLineEditing.noteChanged}
          onRemove={unsurveyedLineEditing.removed}
          onClose={unsurveyedLineEditing.closed}
        />
        <EmptySpaceMenu
          menu={adding.menu}
          label="Project map"
          onChoose={adding.placingChosen}
          onClose={adding.menuClosed}
        />
      </Box>
    </MapLayout>
  )
}

function ProjectMapPage() {
  const projectId = parseId(useParams().id)
  if (projectId === null) {
    return <NotFoundPage />
  }
  // Keyed by id so going back or forward between two projects starts each one with fresh state.
  return <ProjectMap key={projectId} projectId={projectId} />
}

export default ProjectMapPage
