import Container from '@mui/material/Container'
import { useState } from 'react'
import { Outlet } from 'react-router'
import AppHeader from './AppHeader'
import { useAppSession } from './appSession'
import SignInPage from './auth/SignInPage'
import LeaveDialog from './segments/unsaved/LeaveDialog'
import { usePageViews } from './pageViews'
import { FullWindowContext, usePageWidth } from './pageWidth'

function App() {
  const { session, owner, showPages, hidePages, onSignOut, signOutDialog } =
    useAppSession()
  usePageViews()
  const pageWidth = usePageWidth()
  // Whether the page has asked for the whole window below the header (see useFullWindow). The header keeps its column.
  const [fullWindow, setFullWindow] = useState(false)

  return (
    <>
      <AppHeader
        session={session}
        onSignOut={onSignOut}
        pageWidth={pageWidth}
      />
      <Container
        maxWidth={fullWindow ? false : pageWidth}
        disableGutters={fullWindow}
        component="main"
        sx={{ py: fullWindow ? 0 : 4 }}
      >
        {session === null && <SignInPage />}
        {showPages && (
          <div key={owner} hidden={hidePages}>
            <FullWindowContext value={setFullWindow}>
              <Outlet />
            </FullWindowContext>
          </div>
        )}
        <LeaveDialog {...signOutDialog} />
      </Container>
    </>
  )
}

export default App
