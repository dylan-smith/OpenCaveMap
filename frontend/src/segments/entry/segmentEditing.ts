import { useState } from 'react'
import type { LineMarkerType, ShotType } from '../api'
import type { SegmentMapMoves } from '../map/mapPress'
import type { PlacedUnsurveyedLine } from '../map/placingSteps'
import {
  addLineMarker,
  changeLineMarker,
  moveLineMarker,
  newLineMarker,
  removeLineMarker as removeDraftLineMarker,
} from './lineMarkerDraft'
import type { LineMarkerChange } from './lineMarkerDraft'
import {
  clearMessages,
  fieldsChangedAtStation,
  fieldsRemovedWith,
} from './messages'
import type { Messages } from './messages'
import { useReadingKeys } from './readingKeys'
import {
  appendShotAndStation,
  changeShot,
  changeShotType,
  changeStation,
  focusAfterRemoving,
  insertStationAfter,
  newShot,
  newStation,
  removeStationAt,
  rowField,
} from './segmentDraft'
import type { Draft, DraftShot, DraftStation } from './segmentDraft'
import { useStationChange } from './stationChange'
import { markStation } from './stationMarks'
import type { StationMark } from './stationMarks'
import {
  addUnsurveyedLine,
  changeUnsurveyedLineNote,
  moveUnsurveyedLine,
  removeUnsurveyedLine,
} from './unsurveyedLineDraft'

// The segment as it is being entered, and every change the entry screen makes to it: typing in a field, and adding,
// inserting and removing stations with their shots. The messages from a refused save are here too, since a change
// clears the ones it deals with. Loading and saving the segment are useSegmentEntry's, which opens the draft it
// loaded, shows the messages a save came back with, and refuses a save while shots are flagged. What each change
// does to the draft and the messages is in segmentDraft and messages.
export function useSegmentEditing() {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [messages, setMessages] = useState<Messages | null>(null)
  // Set when a save is refused because shots are flagged. Its message shows until none are.
  const [reviewRefused, setReviewRefused] = useState(false)

  const { inputRef, focusOnceShown, handleReadingKeyDown, handleNoteKeyDown } =
    useReadingKeys(draft, addShotAndStation)
  const stationChange = useStationChange(draft, insertAfter, removeStation)

  function clearFieldMessages(fields: string[]) {
    setMessages((previous) => clearMessages(previous, fields))
  }

  function update(changes: Partial<Draft>) {
    setDraft((previous) => previous && { ...previous, ...changes })
    clearFieldMessages(Object.keys(changes))
  }

  function updateStation(key: string, changes: Partial<DraftStation>) {
    setDraft((previous) => previous && changeStation(previous, key, changes))
    if (draft !== null) {
      clearFieldMessages(
        fieldsChangedAtStation(draft, key, Object.keys(changes)),
      )
    }
  }

  function clearShotMessages(key: string, fields: string[]) {
    clearFieldMessages(fields.map((field) => rowField(key, field)))
  }

  function updateShot(key: string, changes: Partial<DraftShot>) {
    setDraft((previous) => previous && changeShot(previous, key, changes))
    clearShotMessages(key, Object.keys(changes))
  }

  // The change map mode's shot menu makes, changing the draft only where the shot's type differs.
  function updateShotType(key: string, type: ShotType) {
    const changed = draft && changeShotType(draft, key, type)
    if (changed !== draft) {
      setDraft(changed)
    }
  }

  // Marks a station as in open water or an end of line, or unmarks it, as a station's menu does, changing the draft only
  // where the value differs.
  function updateStationMark(key: string, mark: StationMark, value: boolean) {
    const changed = draft && markStation(draft, key, mark, value)
    if (changed !== draft) {
      setDraft(changed)
    }
  }

  // The change map mode's shot menu makes to add a line marker of this type, a fraction along the shot with this row
  // key. Returns the new line marker's key, so its panel can open on it.
  function addNewLineMarker(
    shotKey: string,
    type: LineMarkerType,
    position: number,
  ) {
    const lineMarker = newLineMarker(type, position)
    setDraft(
      (previous) => previous && addLineMarker(previous, shotKey, lineMarker),
    )
    return lineMarker.key
  }

  // The changes a line marker's panel makes (see useLineMarkerPanel).
  function updateLineMarker(key: string, changes: LineMarkerChange) {
    setDraft((previous) => previous && changeLineMarker(previous, key, changes))
  }

  // The changes a drag on map mode's segment map makes: of a line marker (see moveLineMarker), and of an unsurveyed line
  // (see moveUnsurveyedLine).
  const mapMoves: SegmentMapMoves = {
    lineMarker: {
      moved: (key, drop, start) =>
        setDraft(
          (previous) => previous && moveLineMarker(previous, key, drop, start),
        ),
    },
    unsurveyedLine: {
      moved: (key, to, from) =>
        setDraft(
          (previous) => previous && moveUnsurveyedLine(previous, key, to, from),
        ),
    },
  }

  function removeLineMarker(key: string) {
    setDraft((previous) => previous && removeDraftLineMarker(previous, key))
  }

  // The change placing an unsurveyed line on map mode's segment map makes (see addUnsurveyedLine).
  function placeUnsurveyedLine(line: PlacedUnsurveyedLine) {
    setDraft((previous) => previous && addUnsurveyedLine(previous, line))
  }

  // The changes an unsurveyed line's panel makes (see useUnsurveyedLinePanel): giving it a note, and removing it.
  const unsurveyedLineChanges = {
    changeUnsurveyedLineNote: (key: string, note: string) =>
      setDraft(
        (previous) => previous && changeUnsurveyedLineNote(previous, key, note),
      ),
    removeUnsurveyedLine: (key: string) =>
      setDraft((previous) => previous && removeUnsurveyedLine(previous, key)),
  }

  function message(field: string) {
    return messages?.fields[field]
  }

  // Returns the new shot, so the keyboard can move to it once it's on the screen.
  function addShotAndStation() {
    const station = newStation()
    const shot = newShot()
    setDraft(
      (previous) => previous && appendShotAndStation(previous, station, shot),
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

  // Runs once the user has confirmed it. The removed rows' messages go with them.
  function removeStation(stationKey: string) {
    if (draft === null || draft.stations.length <= 2) {
      return
    }
    const index = draft.stations.findIndex((row) => row.key === stationKey)
    setDraft((previous) => previous && removeStationAt(previous, index))
    clearFieldMessages(fieldsRemovedWith(draft, index))
    setReviewRefused(false)
    focusOnceShown(focusAfterRemoving(draft, index))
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
    updateShotType,
    updateStationMark,
    addLineMarker: addNewLineMarker,
    updateLineMarker,
    mapMoves,
    removeLineMarker,
    placeUnsurveyedLine,
    ...unsurveyedLineChanges,
    addShotAndStation,
    stationChange,
    inputRef,
    focusOnceShown,
    handleReadingKeyDown,
    handleNoteKeyDown,
  }
}

export type SegmentEditing = ReturnType<typeof useSegmentEditing>
