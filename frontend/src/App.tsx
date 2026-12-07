import { useEffect, useState } from 'react'
import Container from '@mui/material/Container'
import { Outlet, useLocation } from 'react-router'
import AppHeader from './AppHeader'
import { disableGoogleAutoSelect } from './auth/google'
import { setSession, useSession } from './auth/session'
import type { Session } from './auth/session'
import SignInPage from './auth/SignInPage'
import LeaveDialog from './segments/unsaved/LeaveDialog'
import { useUnsavedEntries } from './segments/unsaved/unsavedEntries'
import { trackPageView } from './telemetry'

function signOut() {
  disableGoogleAutoSelect()
  setSession(null)
}

// Who a session belongs to, the same across sign-ins.
function userOf(session: Session) {
  return `${session.provider}:${session.email ?? session.name}`
}

function App() {
  const { pathname } = useLocation()
  const session = useSession()
  const unsaved = useUnsavedEntries()
  // The user the pages belong to, remembered while signed out. null once they've signed out on purpose.
  const [owner, setOwner] = useState(session && userOf(session))
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)

  if (session !== null && userOf(session) !== owner) {
    setOwner(userOf(session))
  }

  // One page view for the first load and one for each route change after it, including back and forward.
  useEffect(() => {
    trackPageView()
  }, [pathname])

  // Losing the sign-in, when it expires or the user signs out in another tab, would otherwise throw away entries
  // they haven't saved. Their page stays, hidden behind the sign-in page, and comes back if the same user signs in
  // again. Keyed by the user, so anyone else gets fresh pages. Pages without unsaved entries go, and load again.
  const keepPages = session === null && unsaved && owner !== null
  const pages = (session !== null || keepPages) && (
    <div key={owner} hidden={session === null}>
      <Outlet />
    </div>
  )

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

  return (
    <>
      <AppHeader session={session} onSignOut={handleSignOut} />
      <Container maxWidth="md" component="main" sx={{ py: 4 }}>
        {session === null && <SignInPage />}
        {pages}
        <LeaveDialog
          open={confirmingSignOut}
          onStay={() => setConfirmingSignOut(false)}
          onLeave={signOutAndDiscard}
        />
      </Container>
    </>
  )
}

export default App
