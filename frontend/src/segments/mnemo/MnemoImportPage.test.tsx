import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import { rejected } from '../fixtures'
import { file, mockMnemoApi, pickFile, recordings } from './fixtures'

vi.mock('../../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('importing from Mnemo', () => {
  // What each cell says is in recordingList.test.ts.
  it('lists the recordings in the picked file, the newest first, each with a checkbox', async () => {
    let sent: FormDataEntryValue | null = null
    mockMnemoApi((url, init) => {
      sent = (init?.body as FormData).get('file')
      return url.endsWith('/api/projects/7/segments/mnemo/recordings')
        ? Promise.resolve(jsonResponse(recordings))
        : Promise.resolve(new Response(null, { status: 404 }))
    })

    const { router } = await pickFile()

    const table = await screen.findByRole('table', { name: 'Recordings' })
    expect(router.state.location.pathname).toBe('/projects/7/segments/import')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Import', 'Map', 'Name', 'Date', 'Shots', 'Length', 'Max depth'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['', '', 'B52', '', '1', '2.29 m', '0 m'],
      ['', '', 'B03', '', '2', '15.84 m', '6.99 m'],
      ['', '', 'B01', '', '1', '2.98 m', '0.02 m'],
    ])
    expect(sent).toBe(file)
  })

  // How the stations are placed is in stationPositions.test.ts.
  it('draws the segment each recording would make in its row', async () => {
    mockMnemoApi(() => Promise.resolve(jsonResponse(recordings)))

    await pickFile()

    const table = await screen.findByRole('table', { name: 'Recordings' })
    const b03 = within(table).getAllByRole('row')[2]
    expect(within(b03).getAllByTestId('segment-map-station')).toHaveLength(3)
  })

  it('says when the file holds no recordings', async () => {
    mockMnemoApi(() => Promise.resolve(jsonResponse([])))

    await pickFile()

    expect(
      await screen.findByText('This file holds no recordings.'),
    ).toBeInTheDocument()
  })

  it('shows why a file was refused, in place of the list', async () => {
    mockMnemoApi(() =>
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

  it('reads another file chosen after one was refused', async () => {
    let reads = 0
    mockMnemoApi(() => {
      reads += 1
      return reads === 1
        ? rejected({ file: ["This file can't be read."] })
        : Promise.resolve(jsonResponse(recordings))
    })
    const { user } = await pickFile()
    await screen.findByText("This file can't be read.")

    await user.click(
      screen.getByRole('button', { name: 'Choose another file' }),
    )
    await user.upload(screen.getByLabelText('Choose a Mnemo file'), file)

    expect(
      await screen.findByRole('table', { name: 'Recordings' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByText("This file can't be read."),
    ).not.toBeInTheDocument()
  })

  it('shows a message when the API cannot be reached', async () => {
    mockMnemoApi(unreachable)

    await pickFile()

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
  })

  it('shows a message when the API fails', async () => {
    mockMnemoApi(() => Promise.resolve(new Response(null, { status: 500 })))

    await pickFile()

    expect(
      await screen.findByText('Unable to read the file.'),
    ).toBeInTheDocument()
  })

  it('says the project does not exist when it is not the user’s', async () => {
    mockMnemoApi(() => Promise.resolve(new Response(null, { status: 404 })))

    await pickFile()

    expect(
      await screen.findByText(
        "That project doesn't exist. It may have been deleted.",
      ),
    ).toBeInTheDocument()
  })

  it('returns to the project when opened without a file, as from a bookmark', async () => {
    mockMnemoApi(() => Promise.resolve(new Response(null, { status: 404 })))

    const { router } = renderAt('/projects/7/segments/import')

    expect(
      await screen.findByRole('button', { name: 'Import from Mnemo' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/projects/7')
  })
})
