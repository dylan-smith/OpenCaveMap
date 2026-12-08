import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../../test/mockFetch'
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

// A fake API that lists the recordings, listed, and answers an import with onImport, given the form sent.
function mockImportApi(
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
async function openList() {
  const opened = await pickFile()
  await screen.findByRole('table', { name: 'Recordings' })
  return opened
}

function checkbox(name: string) {
  return screen.getByRole('checkbox', { name: `Import ${name}` })
}

function ticked() {
  return screen
    .getAllByRole('checkbox')
    .filter((box) => (box as HTMLInputElement).checked)
    .map((box) => box.getAttribute('aria-label'))
}

describe('choosing recordings to import', () => {
  it('starts with nothing ticked, and Import disabled until a row is', async () => {
    mockImportApi()

    const { user } = await openList()

    expect(ticked()).toEqual([])
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled()
    await user.click(checkbox('B03'))
    expect(ticked()).toEqual(['Import B03'])
    expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled()
    await user.click(checkbox('B03'))
    expect(ticked()).toEqual([])
  })

  it('disables a row with no date, saying it needs one', async () => {
    mockImportApi()

    await openList()

    expect(checkbox('B01')).toBeDisabled()
    expect(checkbox('B01')).toHaveAccessibleDescription('Needs a survey date')
  })

  it('selects every row that has a date, then none', async () => {
    mockImportApi()

    const { user } = await openList()

    await user.click(screen.getByRole('button', { name: 'Select all' }))
    expect(ticked()).toEqual(['Import B03', 'Import B52'])
    await user.click(screen.getByRole('button', { name: 'Select none' }))
    expect(ticked()).toEqual([])
  })
})

describe('a recording already imported', () => {
  it('is marked, skipped by select all, and can still be ticked by hand', async () => {
    mockImportApi(undefined, [
      recordings[0],
      { ...recordings[1], alreadyImported: true },
      recordings[2],
    ])

    const { user } = await pickFile()

    expect(checkbox('B03')).toHaveAccessibleDescription('Already imported')
    expect(checkbox('B52')).not.toHaveAccessibleDescription()
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    expect(ticked()).toEqual(['Import B52'])
    await user.click(checkbox('B03'))
    expect(ticked()).toEqual(['Import B03', 'Import B52'])
  })
})

describe('importing the chosen recordings', () => {
  it('sends the file and each ticked row’s position and date, then returns to the project', async () => {
    let sent: [string, FormDataEntryValue][] = []
    mockImportApi((form) => {
      sent = [...form.entries()]
      return Promise.resolve(jsonResponse([]))
    })

    const { user, router } = await openList()
    await user.click(checkbox('B52'))
    await user.click(checkbox('B03'))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/7')
    })
    expect(sent).toEqual([
      ['file', file],
      ['recordings[0].position', '1'],
      ['recordings[0].surveyDate', '2026-03-06'],
      ['recordings[1].position', '2'],
      ['recordings[1].surveyDate', '2026-11-09'],
    ])
  })

  it('shows a refused choice’s message on its row, with the ticks kept', async () => {
    mockImportApi(() =>
      rejected({
        'recordings[1].shots[0].distance': ['Distance must be more than zero.'],
      }),
    )

    const { user } = await openList()
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    expect(
      await screen.findByText("These recordings couldn't be imported."),
    ).toBeInTheDocument()
    const b52 = screen.getByRole('row', { name: /B52/ })
    expect(
      within(b52).getByText('Distance must be more than zero.'),
    ).toBeInTheDocument()
    expect(checkbox('B52')).toHaveAccessibleDescription(
      'Distance must be more than zero.',
    )
    expect(ticked()).toEqual(['Import B03', 'Import B52'])
  })

  it('shows why the file was refused', async () => {
    mockImportApi(() => rejected({ file: ["This file can't be read."] }))

    const { user } = await openList()
    await user.click(checkbox('B03'))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    expect(
      await screen.findByText("This file can't be read."),
    ).toBeInTheDocument()
  })

  it('shows a message when the API cannot be reached, with the ticks kept', async () => {
    mockImportApi(unreachable)

    const { user } = await openList()
    await user.click(checkbox('B03'))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
    expect(ticked()).toEqual(['Import B03'])
  })

  it('says the project does not exist when it is not the user’s', async () => {
    mockImportApi(() => Promise.resolve(new Response(null, { status: 404 })))

    const { user } = await openList()
    await user.click(checkbox('B03'))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    expect(
      await screen.findByText(
        "That project doesn't exist. It may have been deleted.",
      ),
    ).toBeInTheDocument()
  })
})
