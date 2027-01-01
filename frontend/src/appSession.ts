import { useState } from 'react'
import { useAdminAccess } from './auth/adminAccess'
import { disableGoogleAutoSelect } from './auth/google'
import { setSession, useSession } from './auth/session'
import type { Session } from './auth/session'
import { useUnsavedEntries } from './segments/unsaved/unsavedEntries'

function signOut() {
  disableGoogleAutoSelect()
  setSession(null)
}

// Who a session belongs to, the same across sign-ins.
export function userOf(session: Session) {
  return `${session.provider}:${session.email ?? session.name}`
}

// Losing the sign-in, when it expires or the user signs out in another tab, would otherwise throw away entries
// they haven't saved. Their page stays, hidden behind the sign-in page, and comes back if the same user signs in
// again. Pages without unsaved entries go, and load again.
function keepPages(
  session: Session | null,
  unsaved: boolean,
  owner: string | null,
) {
  return session === null && unsaved && owner !== null
}

// The signed-in user, and whether the pages are shown, kept hidden behind the sign-in page, or gone. Signing out
// asks first while there are unsaved entries, with LeaveDialog given the props this returns as signOutDialog.
// adminAccess says whether the user is an admin.
export function useAppSession() {
  const session = useSession()
  const adminAccess = useAdminAccess(session)
  const unsaved = useUnsavedEntries()
  // The user the pages belong to, remembered while signed out. null once they've signed out on purpose.
  const [owner, setOwner] = useState(session && userOf(session))
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)

  if (session !== null && userOf(session) !== owner) {
    setOwner(userOf(session))
  }

  function handleSignOut() {
    if (unsaved) {
      setConfirmingSignOut(true)
    } else {
      signOut()
    }
  }

  // Signing out on purpose discards the entries.
  function signOutAndDiscard() {
    setConfirmingSignOut(false)
    setOwner(null)
    signOut()
  }

  return {
    session,
    adminAccess,
    // Keyed by the user, so anyone else gets fresh pages.
    owner,
    showPages: session !== null || keepPages(session, unsaved, owner),
    hidePages: session === null,
    onSignOut: handleSignOut,
    signOutDialog: {
      open: confirmingSignOut,
      onStay: () => setConfirmingSignOut(false),
      onLeave: signOutAndDiscard,
    },
  }
}
