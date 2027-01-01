import type { RouteObject } from 'react-router'
import AdminPage from './admin/AdminPage'
import App from './App'
import { ErrorFallback } from './ErrorBoundary'
import ProjectMapPage from './projectMap/ProjectMapPage'
import ProjectDetailPage from './projects/ProjectDetailPage'
import ProjectsPage from './projects/ProjectsPage'
import ProjectSegments from './segments/list/ProjectSegments'
import SegmentEntryPage from './segments/entry/SegmentEntryPage'
import MnemoImportPage from './segments/mnemo/MnemoImportPage'
import NotFoundPage from './NotFoundPage'
import type { PageHandle } from './pageWidth'

// The segment entry screen has its segment map beside the readings (see usePageWidth).
const wide: PageHandle = { wide: true }

// The Admin page has a table with many columns.
const wideForAdmins: PageHandle = { wide: true, adminOnly: true }

// The app's pages, rendered inside App's layout. Used by the browser router in main.tsx and the tests' memory router.
export const routes = [
  {
    path: '/',
    element: <App />,
    // Without this the router shows its own developer error page. The caught error is still reported by the root's
    // onCaughtError handler in main.tsx.
    ErrorBoundary: ErrorFallback,
    children: [
      { index: true, element: <ProjectsPage /> },
      {
        path: 'projects/:id',
        element: (
          <ProjectDetailPage>
            {(project, onProjectChange) => (
              <ProjectSegments
                project={project}
                onProjectChange={onProjectChange}
              />
            )}
          </ProjectDetailPage>
        ),
      },
      { path: 'projects/:id/map', element: <ProjectMapPage /> },
      {
        path: 'projects/:id/segments/new',
        element: <SegmentEntryPage />,
        handle: wide,
      },
      { path: 'projects/:id/segments/import', element: <MnemoImportPage /> },
      {
        path: 'projects/:id/segments/:segmentId',
        element: <SegmentEntryPage />,
        handle: wide,
      },
      { path: 'admin', element: <AdminPage />, handle: wideForAdmins },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[]
