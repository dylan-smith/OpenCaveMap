import Container from '@mui/material/Container'
import { Outlet } from 'react-router'
import AppHeader from './AppHeader'
import { useAppSession } from './appSession'
import SignInPage from './auth/SignInPage'
import LeaveDialog from './segments/unsaved/LeaveDialog'
import { usePageViews } from './pageViews'
import { usePageWidth } from './pageWidth'

function App() {
  const { session, owner, showPages, hidePages, onSignOut, signOutDialog } =
    useAppSession()
  usePageViews()
  const pageWidth = usePageWidth()

  return (
    <>
      <AppHeader
        session={session}
        onSignOut={onSignOut}
        pageWidth={pageWidth}
      />
      <Container maxWidth={pageWidth} component="main" sx={{ py: 4 }}>
        {session === null && <SignInPage />}
        {showPages && (
          <div key={owner} hidden={hidePages}>
            <Outlet />
          </div>
        )}
        <LeaveDialog {...signOutDialog} />
      </Container>
    </>
  )
}

export default App
