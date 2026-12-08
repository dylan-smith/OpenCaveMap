import type { RouteObject } from 'react-router'
import App from './App'
import { ErrorFallback } from './ErrorBoundary'
import ProjectDetailPage from './projects/ProjectDetailPage'
import ProjectsPage from './projects/ProjectsPage'
import ProjectSegments from './segments/list/ProjectSegments'
import SegmentEntryPage from './segments/entry/SegmentEntryPage'
import MnemoImportPage from './segments/mnemo/MnemoImportPage'
import NotFoundPage from './NotFoundPage'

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
      { path: 'projects/:id/segments/new', element: <SegmentEntryPage /> },
      { path: 'projects/:id/segments/import', element: <MnemoImportPage /> },
      {
        path: 'projects/:id/segments/:segmentId',
        element: <SegmentEntryPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[]
