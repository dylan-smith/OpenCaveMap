import Container from '@mui/material/Container'
import { Outlet } from 'react-router'
import AppHeader from './AppHeader'
import { useAppSession } from './appSession'
import SignInPage from './auth/SignInPage'
import {
  FullWindowContext,
  mainLayout,
  useFullWindowRequest,
} from './fullWindow'
import LeaveDialog from './segments/unsaved/LeaveDialog'
import { usePageViews } from './pageViews'
import { usePageWidth } from './pageWidth'

function App() {
  const { session, owner, showPages, hidePages, onSignOut, signOutDialog } =
    useAppSession()
  usePageViews()
  const pageWidth = usePageWidth()
  // A page can ask for the whole window below the header (see useFullWindow). The header keeps its column.
  const fullWindow = useFullWindowRequest()
  const { py, ...layout } = mainLayout(
    pageWidth,
    fullWindow.requested,
    showPages && !hidePages,
  )

  return (
    <>
      <AppHeader
        session={session}
        onSignOut={onSignOut}
        pageWidth={pageWidth}
      />
      <Container component="main" {...layout} sx={{ py }}>
        {session === null && <SignInPage />}
        {showPages && (
          <div key={owner} hidden={hidePages}>
            <FullWindowContext value={fullWindow.setRequested}>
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
