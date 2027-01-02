import { useContext } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { AdminAccessContext } from '../auth/adminAccess'
import NotFoundPage from '../NotFoundPage'
import { useAdminData } from './adminData'
import type { AdminTotals } from './api'
import { describeLoadError } from './loadError'
import { totalsShown } from './totals'
import UsersTable from './UsersTable'

function Loading() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper component="section" elevation={2} sx={{ p: 3 }}>
      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  )
}

function Totals({ totals }: { totals: AdminTotals }) {
  return (
    <Stack
      component="ul"
      aria-label="Totals"
      direction="row"
      sx={{ flexWrap: 'wrap', columnGap: 5, rowGap: 2, m: 0, p: 0 }}
    >
      {totalsShown(totals).map(({ label, value }) => (
        <Box key={label} component="li" sx={{ listStyle: 'none' }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {label}
          </Typography>
          <Typography variant="h5" component="p">
            {value.toLocaleString()}
          </Typography>
        </Box>
      ))}
    </Stack>
  )
}

function AdminSections() {
  const { data, errorMessage } = useAdminData()

  if (errorMessage) {
    return <Alert severity="error">{errorMessage}</Alert>
  }
  if (data === null) {
    return <Loading />
  }
  return (
    <Stack spacing={2}>
      <Section title="Admin">
        <Totals totals={data.totals} />
      </Section>
      <Section title="Users">
        <UsersTable users={data.users} />
      </Section>
    </Stack>
  )
}

// For anyone but an admin there is nothing at this address.
function AdminPage() {
  const access = useContext(AdminAccessContext)

  switch (access.status) {
    case 'checking':
      return <Loading />
    case 'notAdmin':
      return <NotFoundPage />
    case 'failed':
      return <Alert severity="error">{describeLoadError(access.error)}</Alert>
    case 'admin':
      return <AdminSections />
  }
}

export default AdminPage
