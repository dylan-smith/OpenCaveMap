import { createLineMarker, deleteLineMarker, replaceLineMarker } from './api'
import type { ShotLineMarker } from './api'
import type { ShotLineMarkerChange } from './shotChanges'

let lastNewId = 0

// An id for a line marker the API hasn't stored yet, which none it stores has.
export function newLineMarkerId() {
  lastNewId -= 1
  return lastNewId
}

// Sends the changes to a project's line markers. A line marker is saved whole, so the changes to one wait for each
// other: each is made to what the one before it stored, and one that fails leaves the next to be made without it.
// added sends a new line marker, whose id is one of newLineMarkerId's until the API gives it its own: stored is called
// with that one, and idOf then gives it for the new one. A change made before then waits for it, and fails with it.
// Each throws when the API refuses it or it fails.
export function lineMarkerSaves(projectId: number) {
  const givenIds = new Map<number, number>()
  // What each line marker is once the changes to it so far have ended, while any is under way.
  const latest = new Map<number, Promise<ShotLineMarker>>()
  const idOf = (id: number) => givenIds.get(id) ?? id

  function remember(id: number, ended: Promise<ShotLineMarker>) {
    latest.set(idOf(id), ended)
    const forget = () => {
      if (latest.get(idOf(id)) === ended) {
        latest.delete(idOf(id))
      }
    }
    void ended.then(forget, forget)
  }

  function queued(
    lineMarker: ShotLineMarker,
    send: (stored: ShotLineMarker) => Promise<ShotLineMarker>,
  ) {
    const before =
      latest.get(idOf(lineMarker.id)) ?? Promise.resolve(lineMarker)
    const sent = before.then(send)
    remember(
      lineMarker.id,
      sent.catch(() => before),
    )
    return sent
  }

  return {
    idOf,
    added: (
      { id: newId, ...lineMarker }: ShotLineMarker,
      stored: (id: number) => void,
    ) => {
      const sent = createLineMarker(projectId, lineMarker).then((created) => {
        const waiting = latest.get(newId)
        latest.delete(newId)
        givenIds.set(newId, created.id)
        if (waiting !== undefined) {
          latest.set(created.id, waiting)
        }
        stored(created.id)
        return { ...created, shotId: lineMarker.shotId }
      })
      remember(newId, sent)
      return sent
    },
    changed: (lineMarker: ShotLineMarker, changes: ShotLineMarkerChange) =>
      queued(lineMarker, async (stored) => {
        const changed = { ...stored, ...changes }
        await replaceLineMarker(projectId, changed)
        return changed
      }),
    removed: (lineMarker: ShotLineMarker) =>
      queued(lineMarker, async (stored) => {
        await deleteLineMarker(projectId, stored.id)
        return stored
      }),
  }
}

export type LineMarkerSaves = ReturnType<typeof lineMarkerSaves>
