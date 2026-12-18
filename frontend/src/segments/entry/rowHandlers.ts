import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { RowFocus } from './rowFocus'
import type { DraftShot, DraftStation } from './segmentDraft'
import type { SegmentEditing } from './segmentEditing'

// What the station and shot rows call, each function given the row's key. The object is the same on every render, so
// a row whose own entries haven't changed doesn't render again when another row's do: on a segment of a hundred
// stations, rendering every row on each key makes typing lag. Each function calls the latest editing and rowFocus, so
// none of them acts on an old draft.
export function useRowHandlers(editing: SegmentEditing, rowFocus: RowFocus) {
  const latest = useRef({ editing, rowFocus })
  useLayoutEffect(() => {
    latest.current = { editing, rowFocus }
  })

  const [handlers] = useState(() => ({
    changeStation: (key: string, changes: Partial<DraftStation>) =>
      latest.current.editing.updateStation(key, changes),
    changeShot: (key: string, changes: Partial<DraftShot>) =>
      latest.current.editing.updateShot(key, changes),
    markOpenWater: (key: string, openWater: boolean) =>
      latest.current.editing.updateOpenWater(key, openWater),
    markEndOfLine: (key: string, endOfLine: boolean) =>
      latest.current.editing.updateEndOfLine(key, endOfLine),
    confirmShot: (key: string) =>
      latest.current.editing.updateShot(key, { review: false }),
    askToInsertAfter: (key: string) =>
      latest.current.editing.stationChange.askToInsertAfter(key),
    askToRemove: (key: string) =>
      latest.current.editing.stationChange.askToRemove(key),
    // The ref callbacks are already the same on every render (see useReadingKeys).
    inputRef: (field: string) => latest.current.editing.inputRef(field),
    readingKeyDown: (key: string, field: string, event: KeyboardEvent) =>
      latest.current.editing.handleReadingKeyDown(key, field, event),
    noteKeyDown: (lastReading: string, event: KeyboardEvent) =>
      latest.current.editing.handleNoteKeyDown(lastReading, event),
    focused: (key: string) => latest.current.rowFocus.rowFocused(key),
    blurred: () => latest.current.rowFocus.rowBlurred(),
    hovered: (key: string, event: PointerEvent) =>
      latest.current.rowFocus.rowHovered(key, event.pointerType),
    hoverEnded: () => latest.current.rowFocus.hoverEnded(),
  }))
  return handlers
}

export type RowHandlers = ReturnType<typeof useRowHandlers>
