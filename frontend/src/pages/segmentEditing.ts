import { useState } from 'react'
import { useReadingKeys } from './readingKeys'
import {
  insertStationAfter,
  newShot,
  newStation,
  removeStationAt,
  rowField,
  shotFields,
  shotRemovedWith,
  stationFields,
} from './segmentDraft'
import type { Draft, DraftShot, DraftStation, Messages } from './segmentDraft'
import { useStationChange } from './stationChange'

// The segment as it is being entered, and every change the entry screen makes to it: typing in a field, and adding,
// inserting and removing stations with their shots. The messages from a refused save are here too, since a change
// clears the ones it deals with. Loading and saving the segment are the page's (SegmentEntryPage), which opens
// the draft it loaded, shows the messages a save came back with, and refuses a save while shots are flagged.
export function useSegmentEditing() {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [messages, setMessages] = useState<Messages | null>(null)
  // Set when a save is refused because shots are flagged. Its message shows until none are.
  const [reviewRefused, setReviewRefused] = useState(false)

  const { inputRef, focusOnceShown, handleReadingKeyDown, handleNoteKeyDown } =
    useReadingKeys(draft, addShotAndStation)
  const stationChange = useStationChange(draft, insertAfter, removeStation)

  // A field's message goes once the user changes that field. The summary goes with the last message.
  function clearMessages(fields: string[]) {
    setMessages((previous) => {
      if (
        previous === null ||
        !fields.some((field) => field in previous.fields)
      ) {
        return previous
      }
      const remaining = Object.fromEntries(
        Object.entries(previous.fields).filter(
          ([field]) => !fields.includes(field),
        ),
      )
      return Object.keys(remaining).length === 0 &&
        previous.general.length === 0
        ? null
        : { ...previous, fields: remaining }
    })
  }

  function update(changes: Partial<Draft>) {
    setDraft((previous) => previous && { ...previous, ...changes })
    clearMessages(Object.keys(changes))
  }

  function updateStation(key: string, changes: Partial<DraftStation>) {
    setDraft(
      (previous) =>
        previous && {
          ...previous,
          stations: previous.stations.map((station) =>
            station.key === key ? { ...station, ...changes } : station,
          ),
        },
    )
    clearMessages(Object.keys(changes).map((field) => rowField(key, field)))
  }

  // Editing a flagged shot's distance or azimuth deals with the flag, as confirming it does.
  function updateShot(key: string, changes: Partial<DraftShot>) {
    const reviewed =
      'distance' in changes || 'azimuth' in changes ? { review: false } : {}
    setDraft(
      (previous) =>
        previous && {
          ...previous,
          shots: previous.shots.map((shot) =>
            shot.key === key ? { ...shot, ...changes, ...reviewed } : shot,
          ),
        },
    )
    clearMessages(Object.keys(changes).map((field) => rowField(key, field)))
  }

  function message(field: string) {
    return messages?.fields[field]
  }

  // Returns the new shot, so the keyboard can move to it once it's on the screen.
  function addShotAndStation() {
    const station = newStation()
    const shot = newShot()
    setDraft(
      (previous) =>
        previous && {
          ...previous,
          stations: [...previous.stations, station],
          shots: [...previous.shots, shot],
        },
    )
    return shot
  }

  // Runs once the user has confirmed it (see useStationChange). Moves to the new shot's distance, where the surveyor
  // types next.
  function insertAfter(stationKey: string) {
    const station = newStation()
    const shot = newShot()
    setDraft((previous) => {
      if (previous === null) {
        return previous
      }
      const index = previous.stations.findIndex((row) => row.key === stationKey)
      return insertStationAfter(previous, index, station, shot)
    })
    setReviewRefused(false)
    focusOnceShown(rowField(shot.key, 'distance'))
  }

  // Runs once the user has confirmed it. The removed rows' messages go with them. The button that asked goes too, so
  // focus moves to the depth of the station before the removed one, or of the new first station.
  function removeStation(stationKey: string) {
    if (draft === null || draft.stations.length <= 2) {
      return
    }
    const index = draft.stations.findIndex((row) => row.key === stationKey)
    const shot = shotRemovedWith(draft, index)
    setDraft((previous) => previous && removeStationAt(previous, index))
    clearMessages([
      ...stationFields.map((field) => rowField(stationKey, field)),
      ...(shot ? shotFields.map((field) => rowField(shot.key, field)) : []),
    ])
    setReviewRefused(false)
    const focusStation = draft.stations[index === 0 ? 1 : index - 1]
    focusOnceShown(rowField(focusStation.key, 'depth'))
  }

  return {
    draft,
    messages,
    reviewRefused,
    // The setter itself, so it is the same function on every render and the page can load with it in an effect.
    open: setDraft,
    showMessages: setMessages,
    refuseUntilReviewed: () => setReviewRefused(true),
    message,
    update,
    updateStation,
    updateShot,
    addShotAndStation,
    stationChange,
    inputRef,
    handleReadingKeyDown,
    handleNoteKeyDown,
  }
}

export type SegmentEditing = ReturnType<typeof useSegmentEditing>
