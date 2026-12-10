import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { Link } from 'react-router'
import type { Project, UnitSystem } from '../../projects/api'
import SegmentMap from '../map/SegmentMap'
import MnemoFileButton from '../mnemo/MnemoFileButton'
import { segmentDetails, segmentTitle, useSegmentList } from './segmentList'

// The segments section of a project page: the list, the way to add one, and the project's unit system. onProjectChange
// gets the project once a new unit system is saved, and the list then reloads in it.
function ProjectSegments({
  project,
  onProjectChange,
}: {
  project: Project
  onProjectChange: (project: Project) => void
}) {
  const projectId = project.id
  const {
    segments,
    loading,
    errorMessage,
    changingUnitSystem,
    unitSystemError,
    changeUnitSystem,
  } = useSegmentList(project, onProjectChange)

  return (
    <Paper
      component="section"
      elevation={2}
      sx={{ p: 3 }}
      aria-labelledby="segments-heading"
    >
      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
      >
        <Typography variant="h6" component="h3" id="segments-heading">
          Segments
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <MnemoFileButton projectId={projectId} variant="outlined">
            Import from Mnemo
          </MnemoFileButton>
          <Button
            component={Link}
            to={`/projects/${projectId}/segments/new`}
            variant="contained"
          >
            Add segment
          </Button>
        </Stack>
      </Stack>

      <ToggleButtonGroup
        exclusive
        size="small"
        aria-label="Unit system"
        value={project.unitSystem}
        disabled={changingUnitSystem}
        onChange={(_event, value: UnitSystem | null) =>
          void changeUnitSystem(value)
        }
        sx={{ mb: 1 }}
      >
        <ToggleButton value="metric">Metric</ToggleButton>
        <ToggleButton value="imperial">Imperial</ToggleButton>
      </ToggleButtonGroup>

      {unitSystemError && <Alert severity="error">{unitSystemError}</Alert>}
      {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress aria-label="Loading" />
        </Box>
      ) : (
        !errorMessage &&
        (segments.length === 0 ? (
          <Typography color="text.secondary">No segments yet.</Typography>
        ) : (
          <List aria-labelledby="segments-heading">
            {segments.map((segment) => (
              <ListItem key={segment.id} divider disablePadding>
                <ListItemButton
                  component={Link}
                  to={`/projects/${projectId}/segments/${segment.id}`}
                >
                  {/* A thumbnail: drawn large and shown small, so its dots and lines are fine. */}
                  <Box sx={{ width: 96, flexShrink: 0, mr: 2 }}>
                    <SegmentMap
                      readings={segment.readings}
                      width={240}
                      height={160}
                    />
                  </Box>
                  <ListItemText
                    primary={segmentTitle(segment)}
                    secondary={segmentDetails(segment)}
                    slotProps={{
                      primary: { sx: { overflowWrap: 'anywhere' } },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ))
      )}
    </Paper>
  )
}

export default ProjectSegments
