import { useEffect, useState } from 'react'
import { describeFetchError } from '../api/errors'
import type { UnitSystem } from '../projects/api'
import { trackException } from '../telemetry'
import { connectFailedMessage, createConnection } from './api'
import type { ProjectMapGroup } from './api'
import type { MapSpot } from './connectedSpots'
import {
  chosenConnection,
  connectingGuideText,
  connectionRequest,
  dimmedSegments,
} from './connectingSteps'
import type { ChosenConnection, Connecting } from './connectingSteps'
import { asksAboutDepths, depthDifferenceText } from './depthDifference'

// Connecting two segments on the project map, as the segment map places an unsurveyed line: started from a spot's
// menu, it asks for the other station in guideText, dims the segments of the first spot's group (dimmed, by id), whose
// stations can't be picked, and ends with Escape or cancel, sending nothing. picked takes a press on a spot: one in
// another group is connected to the first, and connected is called with the connection once the API has made it, for
// the screen to show it. When the two stations' depths differ by more than 1 m, nothing is sent until the surveyor
// answers depthQuestion, the question's text in unitSystem, the project's, or '' when there is none: continued sends
// the connection, and Escape or cancel ends connecting, as they do before. A refusal, or a failure, ends connecting and
// is shown in errorMessage, the API's own message for a refusal, until connecting starts again or errorDismissed is
// called. Presses while a connection is being sent do nothing.
export function useConnecting(
  projectId: number,
  groups: ProjectMapGroup[],
  unitSystem: UnitSystem,
  connected: (connection: ChosenConnection) => Promise<void>,
) {
  const [connecting, setConnecting] = useState<Connecting | null>(null)
  // The connection held back while the surveyor is asked about its stations' depths.
  const [question, setQuestion] = useState<ChosenConnection | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const active = connecting !== null

  // Starts an attempt at connecting, or ends the one under way with null, dropping any question it asked.
  function attempted(next: Connecting | null) {
    setConnecting(next)
    setQuestion(null)
  }

  useEffect(() => {
    if (!active) {
      return
    }
    // Taken as it comes down, before anything else on the page sees it.
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        setConnecting(null)
        setQuestion(null)
      }
    }
    document.addEventListener('keydown', cancel, true)
    return () => document.removeEventListener('keydown', cancel, true)
  }, [active])

  function failed(error: unknown, operation: string) {
    trackException(error, { operation })
    attempted(null)
    setErrorMessage(describeFetchError(error, connectFailedMessage))
  }

  async function send(connection: ChosenConnection) {
    setBusy(true)
    try {
      const { stationId, otherStationId } = connectionRequest(connection)
      await createConnection(projectId, stationId, otherStationId)
    } catch (error) {
      failed(error, 'createConnection')
      return
    } finally {
      setBusy(false)
    }
    attempted(null)
    await connected(connection)
  }

  return {
    connecting: active,
    guideText: connecting === null ? '' : connectingGuideText(connecting),
    dimmed: dimmedSegments(groups, connecting),
    depthQuestion:
      question === null ? '' : depthDifferenceText(question, unitSystem),
    errorMessage,
    started: (from: MapSpot) => {
      setErrorMessage('')
      attempted({ from })
    },
    cancelled: () => attempted(null),
    continued: () => {
      if (question !== null) {
        setQuestion(null)
        void send(question)
      }
    },
    errorDismissed: () => setErrorMessage(''),
    picked: (to: MapSpot) => {
      if (connecting === null || busy || question !== null) {
        return
      }
      const connection = chosenConnection(groups, connecting, to)
      if (connection === null) {
        return
      }
      if (asksAboutDepths(connection)) {
        setQuestion(connection)
      } else {
        void send(connection)
      }
    },
  }
}
