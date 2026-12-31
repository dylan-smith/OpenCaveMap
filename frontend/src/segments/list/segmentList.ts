import { useEffect, useState } from 'react'
import { describeFetchError } from '../../api/errors'
import { updateProject } from '../../projects/api'
import type { Project, UnitSystem } from '../../projects/api'
import { trackEvent, trackException } from '../../telemetry'
import { listSegments } from '../api'
import type { SegmentSummary } from '../api'
import { lengthUnit, roundLength } from '../readings'

// The project's segments as the list shows them, and changing the project's unit system, which reloads the list in
// it. onProjectChange gets the project once a new unit system is saved.
export function useSegmentList(
  project: Project,
  onProjectChange: (project: Project) => void,
) {
  const projectId = project.id
  const [segments, setSegments] = useState<SegmentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [changingUnitSystem, setChangingUnitSystem] = useState(false)
  const [unitSystemError, setUnitSystemError] = useState('')

  useEffect(() => {
    // Ignore a response that arrives after the user has left the page.
    let current = true

    async function load() {
      try {
        const loaded = await listSegments(projectId)
        if (current) {
          setSegments(loaded)
          setErrorMessage('')
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'loadSegments' })
        setErrorMessage(describeFetchError(error, 'Unable to load segments.'))
      } finally {
        if (current) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      current = false
    }
  }, [projectId, project.unitSystem])

  // Saved straight away. The project's saved name goes with it, not whatever is in the rename field.
  async function changeUnitSystem(unitSystem: UnitSystem | null) {
    // The group passes null when its pressed button is clicked again.
    if (unitSystem === null || unitSystem === project.unitSystem) {
      return
    }

    setChangingUnitSystem(true)
    setUnitSystemError('')

    try {
      const saved = await updateProject(projectId, project.name, unitSystem)
      trackEvent('ProjectUnitSystemChanged', { unitSystem })
      setLoading(true)
      onProjectChange(saved)
    } catch (error) {
      trackException(error, { operation: 'saveUnitSystem' })
      setUnitSystemError(
        describeFetchError(error, 'Unable to change the unit system.'),
      )
    } finally {
      setChangingUnitSystem(false)
    }
  }

  return {
    segments,
    loading,
    errorMessage,
    changingUnitSystem,
    unitSystemError,
    changeUnitSystem,
  }
}

// A segment's title in a list of segments: its number, and its name when it has one.
export function segmentTitle(segment: Pick<SegmentSummary, 'number' | 'name'>) {
  return segment.name === null
    ? `Segment ${segment.number}`
    : `Segment ${segment.number} · ${segment.name}`
}

// The line under a segment's title: its survey date, or that it has none, how many stations it has, and its total
// length.
export function segmentDetails(segment: SegmentSummary) {
  const date = segment.surveyDate ?? 'No survey date'
  return `${date} · ${segment.stationCount} stations · ${roundLength(segment.totalLength, segment.unitSystem)} ${lengthUnit(segment.unitSystem)}`
}
