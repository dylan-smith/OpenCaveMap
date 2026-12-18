import { useState } from 'react'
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

// Arrows stay on their shot's row (see DraftShot), so they go with a shot that is removed, and stay on one that is
// re-routed, at the same fraction along its new course. A shot with none adds no words.
// The words for the arrows on the shot at this index, or null when it has none: what they are called as a sentence's
// subject, and the pronoun for them.
function arrowsOn(draft: Draft, index: number) {
  const count = draft.shots[index].lineMarkers.length
  const shot = shotLabel(draft, index)
  if (count === 0) {
    return null
  }
  return count === 1
    ? { subject: `The arrow on ${shot}`, pronoun: 'it' }
    : { subject: `The ${count} arrows on ${shot}`, pronoun: 'them' }
}

// Unsurveyed lines are held on their shot's row as arrows are, so they too go with a shot that is removed, and stay
// on one that is re-routed. The words for those off the shot at this index, as a sentence's subject, or null when it
// has none.
function unsurveyedLinesOff(draft: Draft, index: number) {
  const count = draft.shots[index].unsurveyedLines.length
  const shot = shotLabel(draft, index)
  if (count === 0) {
    return null
  }
  return count === 1
    ? `The unsurveyed line off ${shot}`
    : `The ${count} unsurveyed lines off ${shot}`
}

// What goes with the shot at this index besides the shot itself: its arrows, then its unsurveyed lines.
function removedWithShot(draft: Draft, index: number) {
  const subjects = [
    arrowsOn(draft, index)?.subject,
    unsurveyedLinesOff(draft, index),
  ]
  return subjects.flatMap((subject) =>
    subject ? [`${subject} will be removed.`] : [],
  )
}

function arrowsRerouted(draft: Draft, index: number) {
  const arrows = arrowsOn(draft, index)
  return arrows
    ? [
        `${arrows.subject} will stay on the shot, the same fraction of the way along, so check ${arrows.pronoun} too.`,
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
      ...arrowsRerouted(draft, index),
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
        renumbered,
      ],
    }
  }
  const previous = stationLabel(draft, index - 1)
  const removed = [
    `${station} will be removed, and so will ${shotLabel(draft, index - 1)}, the shot from ${previous} to it.`,
    ...removedWithShot(draft, index - 1),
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
      ...arrowsRerouted(draft, index),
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
