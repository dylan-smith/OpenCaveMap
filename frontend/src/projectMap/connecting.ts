import { useEffect, useState } from 'react'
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
// errorDismissed is called. Presses while a connection is being checked or sent do nothing.
export function useConnecting(
  projectId: number,
  groups: ProjectMapGroup[],
  connected: (connection: ChosenConnection) => Promise<void>,
) {
  const [connecting, setConnecting] = useState<Connecting | null>(null)
  const [question, setQuestion] = useState<DepthQuestion | null>(null)
  const [sending, setSending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const active = connecting !== null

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
    setConnecting(null)
    setErrorMessage(describeFetchError(error, connectFailedMessage))
  }

  async function send(connection: ChosenConnection) {
    setSending(true)
    try {
      const { stationId, otherStationId } = connectionRequest(connection)
      await createConnection(projectId, stationId, otherStationId)
    } catch (error) {
      failed(error, 'createConnection')
      return
    } finally {
      setSending(false)
    }
    setConnecting(null)
    await connected(connection)
  }

  // Sends the connection, or holds it with the question to ask first, worded in the project's unit system.
  async function check(connection: ChosenConnection) {
    if (!asksAboutDepths(connection)) {
      await send(connection)
      return
    }
    setSending(true)
    try {
      const project = await getProject(projectId)
      if (project === null) {
        throw new Error('The project is gone.')
      }
      setQuestion({
        connection,
        text: depthDifferenceText(connection, project.unitSystem),
      })
    } catch (error) {
      failed(error, 'loadProject')
    } finally {
      setSending(false)
    }
  }

  return {
    connecting: active,
    guideText: connecting === null ? '' : connectingGuideText(connecting),
    dimmed: dimmedSegments(groups, connecting),
    // A question that arrives after connecting has ended, with Escape while the project was loading, isn't asked.
    depthQuestion: (active && question?.text) || '',
    errorMessage,
    started: (from: MapPoint) => {
      setErrorMessage('')
      setQuestion(null)
      setConnecting({ from })
    },
    cancelled: () => {
      setConnecting(null)
      setQuestion(null)
    },
    continued: () => {
      if (active && question !== null) {
        setQuestion(null)
        void send(question.connection)
      }
    },
    errorDismissed: () => setErrorMessage(''),
    picked: (to: MapPoint) => {
      if (connecting === null || sending || question !== null) {
        return
      }
      const connection = chosenConnection(groups, connecting, to)
      if (connection !== null) {
        void check(connection)
      }
    },
  }
}
