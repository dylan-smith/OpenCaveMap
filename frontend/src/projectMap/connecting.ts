import { useEffect, useRef, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { getProject } from '../projects/api'
import { trackException } from '../telemetry'
import { connectFailedMessage, createConnection } from './api'
import type { ProjectMapGroup } from './api'
import type { MapPoint } from './connectedPoints'
import {
  chosenConnection,
  connectingGuideText,
  connectionRequest,
  dimmedSegments,
} from './connectingSteps'
import type { ChosenConnection, Connecting } from './connectingSteps'
import { asksAboutDepths, depthDifferenceText } from './depthDifference'

// A connection held back while the surveyor is asked about its stations' depths, with what the question says.
type DepthQuestion = { connection: ChosenConnection; text: string }

// Connecting two segments on the project map, as the segment map places an unsurveyed line: started from a point's
// menu, it asks for the other station in guideText, dims the segments of the first point's group (dimmed, by id), whose
// stations can't be picked, and ends with Escape or cancel, sending nothing. picked takes a press on a point: one in
// another group is connected to the first, and connected is called with the connection once the API has made it, for
// the screen to show it. When the two stations' depths differ by more than 1 m, nothing is sent until the surveyor
// answers depthQuestion, the question's text in the project's unit system (loaded for it), or '' when there is none:
// continued sends the connection, and Escape or cancel ends connecting, as they do before. A refusal, or a failure,
// ends connecting and is shown in errorMessage, the API's own message for a refusal, until connecting starts again or
// errorDismissed is called. Presses while the project is loading or a connection is being sent do nothing.
export function useConnecting(
  projectId: number,
  groups: ProjectMapGroup[],
  connected: (connection: ChosenConnection) => Promise<void>,
) {
  const [connecting, setConnecting] = useState<Connecting | null>(null)
  // The attempt under way, for an answer that arrives late to check it still is: each start of connecting is a new
  // Connecting, and ending it leaves null.
  const attempt = useRef<Connecting | null>(null)
  const [question, setQuestion] = useState<DepthQuestion | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const active = connecting !== null

  // Starts an attempt at connecting, or ends the one under way with null, dropping any question it asked.
  function attempted(next: Connecting | null) {
    attempt.current = next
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
        attempt.current = null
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

  // Sends the connection, or holds it with the question to ask first, worded in the project's unit system. The
  // project's answer belongs to the attempt that asked for it, and is dropped, success or failure, once that attempt
  // has ended, even when another has started since.
  async function askOrSend(connection: ChosenConnection, asking: Connecting) {
    if (!asksAboutDepths(connection)) {
      await send(connection)
      return
    }
    setBusy(true)
    try {
      const project = await getProject(projectId)
      if (attempt.current !== asking) {
        return
      }
      if (project === null) {
        throw new Error('The project is gone.')
      }
      setQuestion({
        connection,
        text: depthDifferenceText(connection, project.unitSystem),
      })
    } catch (error) {
      if (attempt.current === asking) {
        failed(error, 'loadProject')
      }
    } finally {
      setBusy(false)
    }
  }

  return {
    connecting: active,
    guideText: connecting === null ? '' : connectingGuideText(connecting),
    dimmed: dimmedSegments(groups, connecting),
    depthQuestion: question?.text ?? '',
    errorMessage,
    started: (from: MapPoint) => {
      setErrorMessage('')
      attempted({ from })
    },
    cancelled: () => attempted(null),
    continued: () => {
      if (question !== null) {
        setQuestion(null)
        void send(question.connection)
      }
    },
    errorDismissed: () => setErrorMessage(''),
    picked: (to: MapPoint) => {
      if (connecting === null || busy || question !== null) {
        return
      }
      const connection = chosenConnection(groups, connecting, to)
      if (connection !== null) {
        void askOrSend(connection, connecting)
      }
    },
  }
}
