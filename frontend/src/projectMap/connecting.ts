import { useEffect, useState } from 'react'
import { describeFetchError } from '../api/errors'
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

// Connecting two segments on the project map, as the segment map places an unsurveyed line: started from a point's
// menu, it asks for the other station in guideText, dims the segments of the first point's group (dimmed, by id), whose
// stations can't be picked, and ends with Escape or cancel, sending nothing. picked takes a press on a point: one in
// another group is connected to the first, and connected is called with the connection once the API has made it, for
// the screen to show it. A refusal, or a failure, ends connecting and is shown in errorMessage, the API's own message
// for a refusal, until connecting starts again or errorDismissed is called. Presses while a connection is being sent do
// nothing.
export function useConnecting(
  projectId: number,
  groups: ProjectMapGroup[],
  connected: (connection: ChosenConnection) => Promise<void>,
) {
  const [connecting, setConnecting] = useState<Connecting | null>(null)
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
      }
    }
    document.addEventListener('keydown', cancel, true)
    return () => document.removeEventListener('keydown', cancel, true)
  }, [active])

  async function send(connection: ChosenConnection) {
    setSending(true)
    try {
      const { stationId, otherStationId } = connectionRequest(connection)
      await createConnection(projectId, stationId, otherStationId)
    } catch (error) {
      trackException(error, { operation: 'createConnection' })
      setConnecting(null)
      setErrorMessage(describeFetchError(error, connectFailedMessage))
      return
    } finally {
      setSending(false)
    }
    setConnecting(null)
    await connected(connection)
  }

  return {
    connecting: active,
    guideText: connecting === null ? '' : connectingGuideText(connecting),
    dimmed: dimmedSegments(groups, connecting),
    errorMessage,
    started: (from: MapPoint) => {
      setErrorMessage('')
      setConnecting({ from })
    },
    cancelled: () => setConnecting(null),
    errorDismissed: () => setErrorMessage(''),
    picked: (to: MapPoint) => {
      if (connecting === null || sending) {
        return
      }
      const connection = chosenConnection(groups, connecting, to)
      if (connection !== null) {
        // Sent at once: a question before sending, such as about the stations' depths, steps in here.
        void send(connection)
      }
    },
  }
}
