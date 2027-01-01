import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import { Link } from 'react-router'
import caveMark from './assets/cave-mark.webp'
import caveWide from './assets/cave-wide.webp'
import wordmark from './assets/wordmark.webp'
import { headerPaddingY, logoHeight } from './appHeaderHeight'
import type { Session } from './auth/session'

// The logo is drawn for a near-black background. index.html's theme-color matches it.
const background = '#010812'

type AppHeaderProps = {
  session: Session | null
  // Only an admin sees the link to the Admin page.
  isAdmin: boolean
  onSignOut: () => void
  // The page's column width, which the band's contents line up with (see usePageWidth). A page laid out across the
  // whole window (see useFullWindow) leaves them in that column.
  pageWidth: 'md' | 'lg'
}

// Signed in, a band across the top of the page with the logo and the user. Signed out, the logo large.
function AppHeader({ session, isAdmin, onSignOut, pageWidth }: AppHeaderProps) {
  return (
    <Box component="header" sx={{ bgcolor: background, color: '#fff' }}>
      {session ? (
        <Container
          maxWidth={pageWidth}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            py: `${headerPaddingY}px`,
          }}
        >
          <Typography component="h1" sx={{ minWidth: 0, mr: 'auto' }}>
            <Box
              component={Link}
              to="/"
              sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
            >
              <Box
                component="img"
                src={caveMark}
                alt=""
                width={240}
                height={150}
                sx={{
                  display: { xs: 'block', sm: 'none' },
                  width: 'auto',
                  height: logoHeight.xs,
                }}
              />
              <Box
                component="img"
                src={caveWide}
                alt=""
                width={960}
                height={367}
                sx={{
                  display: { xs: 'none', sm: 'block' },
                  width: 'auto',
                  height: logoHeight.sm,
                }}
              />
              <Box
                component="img"
                src={wordmark}
                alt="OpenCaveMap"
                width={900}
                height={119}
                sx={{
                  display: 'block',
                  minWidth: 0,
                  width: { xs: 136, sm: 182 },
                  height: 'auto',
                }}
              />
            </Box>
          </Typography>
          {isAdmin && (
            <Box component="nav" sx={{ flexShrink: 0 }}>
              <Button component={Link} to="/admin" size="small" color="inherit">
                Admin
              </Button>
            </Box>
          )}
          <Avatar
            src={session.pictureUrl}
            alt=""
            sx={{ width: 28, height: 28, fontSize: 14 }}
          >
            {session.name.charAt(0).toUpperCase()}
          </Avatar>
          <Typography
            variant="body2"
            noWrap
            sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0 }}
          >
            {session.name}
          </Typography>
          <Button
            size="small"
            color="inherit"
            onClick={onSignOut}
            sx={{ flexShrink: 0 }}
          >
            Sign out
          </Button>
        </Container>
      ) : (
        <Container maxWidth="md" sx={{ py: 5, textAlign: 'center' }}>
          <Typography component="h1">
            <Box
              component={Link}
              to="/"
              sx={{ display: 'block', width: 'fit-content', mx: 'auto' }}
            >
              <Box
                component="img"
                src={caveWide}
                alt=""
                width={960}
                height={367}
                sx={{
                  display: 'block',
                  width: 480,
                  maxWidth: '100%',
                  height: 'auto',
                  mx: 'auto',
                }}
              />
              <Box
                component="img"
                src={wordmark}
                alt="OpenCaveMap"
                width={900}
                height={119}
                sx={{
                  display: 'block',
                  width: 380,
                  maxWidth: '85%',
                  height: 'auto',
                  mx: 'auto',
                  mt: 3,
                }}
              />
            </Box>
          </Typography>
          <Typography sx={{ mt: 3, color: 'rgba(255, 255, 255, 0.75)' }}>
            Survey, map and share caves.
          </Typography>
        </Container>
      )}
    </Box>
  )
}

export default AppHeader
