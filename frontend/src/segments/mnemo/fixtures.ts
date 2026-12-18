import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { jsonResponse, mockFetch } from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import { project } from '../fixtures'
import type { RecordingSummary } from './api'

export const file = new File(['5;68;89;101;'], 'MNEMO.DMP')

// A fake API for project 7, which has no segments. Reading or importing a file goes to onMnemo.
export function mockMnemoApi(
  onMnemo: (url: string, init?: RequestInit) => Promise<Response>,
) {
  return mockFetch((url, init) => {
    if (url.endsWith('/api/projects/7')) {
      return Promise.resolve(jsonResponse(project))
    }
    if (url.endsWith('/api/projects/7/segments')) {
      return Promise.resolve(jsonResponse([]))
    }
    return onMnemo(url, init)
  })
}

// Picks the file with project 7's Import from Mnemo button, which opens the import screen with it.
export async function pickFile() {
  const user = userEvent.setup()
  const { router } = renderAt('/projects/7')
  await screen.findByRole('button', { name: 'Import from Mnemo' })
  await user.upload(screen.getByLabelText('Choose a Mnemo file'), file)
  return { user, router }
}

// The excerpt's recordings, as the API lists them for a metric project. B01's clock was unset.
export const recordings: RecordingSummary[] = [
  {
    position: 0,
    name: 'B01',
    date: null,
    shotCount: 1,
    totalLength: 2.98,
    maxDepth: 0.02,
    unitSystem: 'metric',
    alreadyImported: false,
    readings: {
      stations: [
        { depth: 0.02, openWater: false, stationType: 'none' },
        { depth: 0, openWater: false, stationType: 'none' },
      ],
      shots: [{ distance: 2.98, azimuth: 56.55, type: 'permanent' }],
    },
  },
  {
    position: 1,
    name: 'B03',
    date: '2026-03-06',
    shotCount: 2,
    totalLength: 15.84,
    maxDepth: 6.99,
    unitSystem: 'metric',
    alreadyImported: false,
    readings: {
      stations: [
        { depth: 0.49, openWater: false, stationType: 'none' },
        { depth: 5.1, openWater: false, stationType: 'none' },
        { depth: 6.99, openWater: false, stationType: 'none' },
      ],
      shots: [
        { distance: 9.21, azimuth: 174.8, type: 'permanent' },
        { distance: 6.63, azimuth: 82.95, type: 'permanent' },
      ],
    },
  },
  {
    position: 2,
    name: 'B52',
    date: '2026-11-09',
    shotCount: 1,
    totalLength: 2.29,
    maxDepth: 0,
    unitSystem: 'metric',
    alreadyImported: false,
    readings: {
      stations: [
        { depth: 0, openWater: false, stationType: 'none' },
        { depth: 0, openWater: false, stationType: 'none' },
      ],
      shots: [{ distance: 2.29, azimuth: 329.05, type: 'permanent' }],
    },
  },
]

// A recording at position, named B0 and its position, dated 2026-03-06 and otherwise B03 in a metric project, with
// changes made to it.
export function recording(
  position: number,
  changes: Partial<RecordingSummary> = {},
): RecordingSummary {
  return {
    ...recordings[1],
    position,
    name: `B0${position}`,
    date: '2026-03-06',
    ...changes,
  }
}

// A fake API that lists the recordings, listed, and answers an import with onImport, given the form sent.
export function mockImportApi(
  onImport: (form: FormData) => Promise<Response> = () =>
    Promise.resolve(jsonResponse([])),
  listed = recordings,
) {
  return mockMnemoApi((url, init) => {
    if (url.endsWith('/api/projects/7/segments/mnemo/recordings')) {
      return Promise.resolve(jsonResponse(listed))
    }
    if (url.endsWith('/api/projects/7/segments/mnemo/import')) {
      return onImport(init?.body as FormData)
    }
    return Promise.resolve(new Response(null, { status: 404 }))
  })
}

// Picks the file for project 7 and waits for its list.
export async function openList() {
  const opened = await pickFile()
  await screen.findByRole('table', { name: 'Recordings' })
  return opened
}

export function checkbox(name: string) {
  return screen.getByRole('checkbox', { name: `Import ${name}` })
}

// The labels of the ticked rows' checkboxes, in list order.
export function ticked() {
  return screen
    .getAllByRole('checkbox')
    .filter((box) => (box as HTMLInputElement).checked)
    .map((box) => box.getAttribute('aria-label'))
}

// The Import button above the list, or the one below it.
export function importButton(where: 'above' | 'below' = 'below') {
  const [above, below] = screen.getAllByRole('button', { name: 'Import' })
  return where === 'above' ? above : below
}
