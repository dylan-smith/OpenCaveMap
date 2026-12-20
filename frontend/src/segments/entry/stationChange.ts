import { useState } from 'react'
import { stationLabelAt } from '../stationLabel'
import { shotLabel, stationLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'

// Inserting or removing a station changes more than its own row: stations and shots come and go in pairs, one shot
// can end up joining different stations, and the rows after are renumbered (see insertStationAfter and
// removeStationAt). So the screen says what will happen and asks first. The words use the labels the rows have
// before the change, which are the ones on the screen while the question is open.
export type StationChange = {
  action: 'insert' | 'remove'
  stationKey: string
  title: string
  effects: string[]
}

const flagged = 'It will be flagged so you can check its distance and azimuth.'

// A shot's line markers and unsurveyed lines stay on its row (see DraftShot), so they go with a shot that is removed,
// and stay on one that is re-routed, at the same fraction along its new course. A shot with none adds no words.
// What this many of them on a shot are called as a sentence's subject, such as "The 2 arrows on Shot 3.1", or null
// when there are none.
function countedSubject(
  count: number,
  one: string,
  many: string,
  onShot: string,
) {
  if (count === 0) {
    return null
  }
  return count === 1 ? `The ${one} ${onShot}` : `The ${count} ${many} ${onShot}`
}

// The words for the line markers on the shot at this index, or null when it has none: their subject, and their
// pronoun. Every line marker is an arrow for now, and is called one.
function lineMarkersOn(draft: Draft, index: number) {
  const count = draft.shots[index].lineMarkers.length
  const subject = countedSubject(
    count,
    'arrow',
    'arrows',
    `on ${shotLabel(draft, index)}`,
  )
  return subject === null
    ? null
    : { subject, pronoun: count === 1 ? 'it' : 'them' }
}

function unsurveyedLinesOff(draft: Draft, index: number) {
  return countedSubject(
    draft.shots[index].unsurveyedLines.length,
    'unsurveyed line',
    'unsurveyed lines',
    `off ${shotLabel(draft, index)}`,
  )
}

// What goes with the shot at this index besides the shot itself: its line markers, then its unsurveyed lines.
function removedWithShot(draft: Draft, index: number) {
  const subjects = [
    lineMarkersOn(draft, index)?.subject,
    unsurveyedLinesOff(draft, index),
  ]
  return subjects.flatMap((subject) =>
    subject ? [`${subject} will be removed.`] : [],
  )
}

// A removed station's connections go with it, one line each, naming the station at the other end, in another segment,
// by its label. A station added here and not saved yet has none.
function connectionsRemoved(draft: Draft, index: number) {
  return draft.stations[index].connections.map(
    ({ segmentNumber, position }) =>
      `The connection to ${stationLabelAt(segmentNumber, position)} will be removed.`,
  )
}

function lineMarkersRerouted(draft: Draft, index: number) {
  const lineMarkers = lineMarkersOn(draft, index)
  return lineMarkers
    ? [
        `${lineMarkers.subject} will stay on the shot, the same fraction of the way along, so check ${lineMarkers.pronoun} too.`,
      ]
    : []
}

function insertion(draft: Draft, index: number) {
  const station = stationLabel(draft, index)
  const effects = [
    `A new station will be added after ${station}, with a new shot from ${station} to it.`,
  ]
  // After the last station there is no shot to move, and nothing after it to renumber.
  if (index < draft.stations.length - 1) {
    const next = stationLabel(draft, index + 1)
    effects.push(
      `${shotLabel(draft, index)}, which runs from ${station} to ${next}, will run from the new station to ${next} instead. ${flagged}`,
      ...lineMarkersRerouted(draft, index),
      'The stations and shots after the new ones will be renumbered.',
    )
  }
  return { title: `Insert a station after ${station}?`, effects }
}

function removal(draft: Draft, index: number) {
  const station = stationLabel(draft, index)
  const title = `Remove ${station}?`
  const renumbered = 'The stations and shots after them will be renumbered.'
  // The first station has no shot arriving at it, so the shot leaving it goes instead.
  if (index === 0) {
    const next = stationLabel(draft, 1)
    return {
      title,
      effects: [
        `${station} will be removed, and so will ${shotLabel(draft, 0)}, the shot from it to ${next}.`,
        ...removedWithShot(draft, 0),
        ...connectionsRemoved(draft, 0),
        renumbered,
      ],
    }
  }
  const previous = stationLabel(draft, index - 1)
  const removed = [
    `${station} will be removed, and so will ${shotLabel(draft, index - 1)}, the shot from ${previous} to it.`,
    ...removedWithShot(draft, index - 1),
    ...connectionsRemoved(draft, index),
  ]
  // The last station has no shot leaving it to join other stations, and nothing after it to renumber.
  if (index === draft.stations.length - 1) {
    return { title, effects: removed }
  }
  const next = stationLabel(draft, index + 1)
  return {
    title,
    effects: [
      ...removed,
      `${shotLabel(draft, index)}, which runs from ${station} to ${next}, will run from ${previous} to ${next} instead. ${flagged}`,
      ...lineMarkersRerouted(draft, index),
      renumbered,
    ],
  }
}

// The title and the lines the dialog shows before inserting a station after the one at this index, or removing it.
export function stationChangeWords(
  draft: Draft,
  action: StationChange['action'],
  index: number,
) {
  return action === 'insert' ? insertion(draft, index) : removal(draft, index)
}

// Asks before inserting a station after a row, or removing one. A row's menu items call askToInsertAfter and
// askToRemove, which open StationChangeDialog with the props this returns as dialog, and insertAfter or removeStation
// runs once the user confirms.
export function useStationChange(
  draft: Draft | null,
  insertAfter: (stationKey: string) => void,
  removeStation: (stationKey: string) => void,
) {
  // What is being asked. It's kept once answered, so the dialog still has its words while it fades out.
  const [change, setChange] = useState<StationChange | null>(null)
  const [open, setOpen] = useState(false)

  function ask(action: StationChange['action'], stationKey: string) {
    if (draft === null) {
      return
    }
    const index = draft.stations.findIndex((row) => row.key === stationKey)
    const words = stationChangeWords(draft, action, index)
    setChange({ action, stationKey, ...words })
    setOpen(true)
  }

  return {
    askToInsertAfter: (stationKey: string) => ask('insert', stationKey),
    askToRemove: (stationKey: string) => ask('remove', stationKey),
    dialog: {
      change,
      open,
      onCancel: () => setOpen(false),
      // A second click while the dialog fades out does nothing.
      onConfirm: () => {
        if (!open || change === null) {
          return
        }
        setOpen(false)
        if (change.action === 'insert') {
          insertAfter(change.stationKey)
        } else {
          removeStation(change.stationKey)
        }
      },
    },
  }
}
