import { createContext, useEffect, useState } from 'react'
import { describeFetchError } from '../api/errors'
import { trackException } from '../telemetry'
import { getMe } from './api'
import type { Session } from './session'

// Whether the signed-in user is an admin, which only the API knows: still being asked, answered, or not known because
// asking failed.
export type AdminAccess =
  | { status: 'checking' }
  | { status: 'admin' }
  | { status: 'notAdmin' }
  | { status: 'failed'; message: string }

const checking: AdminAccess = { status: 'checking' }

// How the shell tells the Admin page whether to show itself (see useAdminAccess).
export const AdminAccessContext = createContext<AdminAccess>(checking)

// Asks the API about each sign-in once. A new sign-in is checking until its own answer arrives.
export function useAdminAccess(session: Session | null): AdminAccess {
  const [answer, setAnswer] = useState<{
    session: Session
    access: AdminAccess
  } | null>(null)

  useEffect(() => {
    if (session === null) {
      return
    }
    let current = true
    const asked = session

    async function ask() {
      const access = await loadAccess()
      if (current) {
        setAnswer({ session: asked, access })
      }
    }

    void ask()
    return () => {
      current = false
    }
  }, [session])

  return answer !== null && answer.session === session
    ? answer.access
    : checking
}

async function loadAccess(): Promise<AdminAccess> {
  try {
    const { isAdmin } = await getMe()
    return { status: isAdmin ? 'admin' : 'notAdmin' }
  } catch (error) {
    trackException(error, { operation: 'load' })
    return {
      status: 'failed',
      message: describeFetchError(error, 'Unable to load the Admin page.'),
    }
  }
}
