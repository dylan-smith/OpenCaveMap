import type { ShotType } from '../segments/api'
import { setShotType } from './api'

// Sends the changes to the types of a project's shots. The changes to one shot wait for each other, so they are stored
// in the order they are made, and one that fails doesn't stop the next. Each throws when the API refuses it or it fails.
export function shotTypeSaves(projectId: number) {
  // Each shot's last change so far, settled whether or not it was stored.
  const latest = new Map<number, Promise<void>>()
  return (shotId: number, type: ShotType) => {
    const before = latest.get(shotId) ?? Promise.resolve()
    const sent = before.then(() => setShotType(projectId, shotId, type))
    latest.set(
      shotId,
      sent.catch(() => {}),
    )
    return sent
  }
}
