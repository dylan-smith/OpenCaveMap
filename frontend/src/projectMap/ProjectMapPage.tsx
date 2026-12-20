import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Typography from '@mui/material/Typography'
import { Link, useParams } from 'react-router'
import { fullWindowHeight } from '../fullWindow'
import NotFoundPage from '../NotFoundPage'
import { parseId } from '../parseId'
import { projectNotFoundMessage } from '../projects/projectNotFound'
import ConnectingGuide from './ConnectingGuide'
import DepthDifferenceDialog from './DepthDifferenceDialog'
import ProjectMapDrawing from './ProjectMapDrawing'
import { useProjectMapScreen } from './projectMapScreen'
import ProjectMapStationMenu from './ProjectMapStationMenu'

// The project map of one project, across the window below the app header: a line with the link back to the project and
// the heading, and the drawing of every segment filling the rest (see ProjectMapDrawing). A click or tap on a station,
// or Enter on its button, opens its menu there, from which "Connect to…" connects it to a station of another segment,
// with the guide over the drawing (see ConnectingGuide), asking first when the stations' depths differ by more than 1 m
// (see DepthDifferenceDialog). It edits nothing else.
function ProjectMap({ projectId }: { projectId: number }) {
  const {
    loading,
    notFound,
    errorMessage,
    loaded,
    laidOut,
    points,
    connecting,
    menu,
    stationClicked,
    menuChosen,
    menuClosed,
  } = useProjectMapScreen(projectId)

  if (notFound) {
    return <NotFoundPage message={projectNotFoundMessage} />
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateRows: 'auto minmax(0, 1fr)',
        height: fullWindowHeight,
        minHeight: 400,
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Button component={Link} to={`/projects/${projectId}`}>
          ← Back to project
        </Button>
        <Typography variant="h6" component="h2">
          Project map
        </Typography>
      </Box>
      <Box sx={{ minHeight: 0, position: 'relative' }}>
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress aria-label="Loading" />
          </Box>
        )}
        {errorMessage && (
          <Alert severity="error" sx={{ m: 2 }}>
            {errorMessage}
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
              points={points}
              dimmed={connecting.dimmed}
              onStationClick={stationClicked}
            />
          ))}
        <ConnectingGuide
          guideText={connecting.guideText}
          errorMessage={connecting.errorMessage}
          onCancel={connecting.cancelled}
          onDismiss={connecting.errorDismissed}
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
      </Box>
    </Box>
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
