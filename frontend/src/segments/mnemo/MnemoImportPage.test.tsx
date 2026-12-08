import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  jsonResponse,
  mockFetch,
  unreachable,
  unreachableMessage,
} from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import { rejected } from '../fixtures'

vi.mock('../../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

// The excerpt's recordings, as the API lists them for a metric project. B01's clock was unset.
const recordings = [
  {
    position: 0,
    name: 'B01',
    date: null,
    shotCount: 1,
    totalLength: 2.98,
    maxDepth: 0.02,
    unitSystem: 'metric',
  },
  {
    position: 1,
    name: 'B03',
    date: '2026-03-06',
    shotCount: 2,
    totalLength: 15.84,
    maxDepth: 6.99,
    unitSystem: 'metric',
  },
]

const file = new File(['5;68;89;101;'], 'MNEMO.DMP')

beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

// Opens the import screen for project 7, and picks the file.
async function pickFile() {
  const user = userEvent.setup()
  renderAt('/projects/7/segments/import')
  await user.upload(screen.getByLabelText('Choose a Mnemo file'), file)
}

describe('importing from Mnemo', () => {
  // What each cell says is in recordingList.test.ts.
  it('lists the recordings in the picked file, in order, with a blank date for an unset clock', async () => {
    let sent: FormDataEntryValue | null = null
    mockFetch((url, init) => {
      sent = (init?.body as FormData).get('file')
      return url.endsWith('/api/projects/7/segments/mnemo/recordings')
        ? Promise.resolve(jsonResponse(recordings))
        : Promise.resolve(new Response(null, { status: 404 }))
    })

    await pickFile()

    const table = await screen.findByRole('table', { name: 'Recordings' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Name', 'Date', 'Shots', 'Length', 'Max depth'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['B01', '', '1', '2.98 m', '0.02 m'],
      ['B03', '2026-03-06', '2', '15.84 m', '6.99 m'],
    ])
    expect(sent).toBe(file)
  })

  it('says when the file holds no recordings', async () => {
    mockFetch(() => Promise.resolve(jsonResponse([])))

    await pickFile()

    expect(
      await screen.findByText('This file holds no recordings.'),
    ).toBeInTheDocument()
  })

  it('shows why a file was refused, in place of the list', async () => {
    mockFetch(() =>
      rejected({
        file: [
          "This file can't be read. It isn't a complete Mnemo version 5 file.",
        ],
      }),
    )

    await pickFile()

    expect(
      await screen.findByText(
        "This file can't be read. It isn't a complete Mnemo version 5 file.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows a message when the API cannot be reached', async () => {
    mockFetch(unreachable)

    await pickFile()

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
  })

  it('shows a message when the API fails', async () => {
    mockFetch(() => Promise.resolve(new Response(null, { status: 500 })))

    await pickFile()

    expect(
      await screen.findByText('Unable to read the file.'),
    ).toBeInTheDocument()
  })

  it('says the project does not exist when it is not the user’s', async () => {
    mockFetch(() => Promise.resolve(new Response(null, { status: 404 })))

    await pickFile()

    expect(
      await screen.findByText(
        "That project doesn't exist. It may have been deleted.",
      ),
    ).toBeInTheDocument()
  })
})
