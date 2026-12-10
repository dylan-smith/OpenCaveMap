import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import {
  mockApi,
  openNewSegment,
  rejected,
  removeStation,
  savedSegment,
  wideScreen,
} from '../fixtures'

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

// Saved segment 3 opens in map mode on a wide screen.
async function openSavedSegment() {
  renderAt('/projects/7/segments/12')
  return screen.findByRole('heading', { name: 'Segment 3' })
}

// Map mode is told apart by what it shows: the dense list of readings, and no form.
function inMapMode() {
  return (
    screen.queryByRole('table', { name: 'Readings' }) !== null &&
    screen.queryByLabelText('Name') === null
  )
}

const saveButton = () => screen.getByRole('button', { name: 'Save segment' })

const smallMap = () =>
  screen.getByRole('button', { name: 'Enlarge segment map' })

const denseList = () => screen.getByRole('group', { name: 'Edit readings' })

describe('saving and deleting in map mode', () => {
  it('saves from map mode without switching modes, and returns to the project page', async () => {
    const user = userEvent.setup()
    wideScreen()
    let respond: (response: Response) => void = () => undefined
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return new Promise((resolve) => (respond = resolve))
      },
    })
    await openSavedSegment()

    await user.click(saveButton())

    expect(inMapMode()).toBe(true)
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(replaced).toMatchObject({ name: 'Side passage' })
    act(() => respond(jsonResponse(savedSegment())))
    expect(
      await screen.findByRole('heading', { name: 'Crystal Cave' }),
    ).toBeInTheDocument()
  })

  it('switches to edit mode to show the messages when the API rejects the segment', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi({ onReplace: () => rejected() })
    await openSavedSegment()

    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This segment couldn't be saved. 1 field needs fixing.",
    )
    expect(inMapMode()).toBe(false)
    expect(screen.getByLabelText('Station 3.1 depth (m)')).toBeInvalid()
  })

  it('switches to edit mode to show the message when flagged shots need checking', async () => {
    const user = userEvent.setup()
    wideScreen()
    const api = mockApi()
    await openSavedSegment()
    await user.click(denseList())
    await removeStation('Station 3.1')
    await user.click(smallMap())

    await user.click(saveButton())

    expect(inMapMode()).toBe(false)
    expect(screen.getByRole('alert')).toHaveTextContent(
      "This segment can't be saved until its flagged shots are checked.",
    )
    expect(api).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ method: 'PUT' }),
    )
  })

  it("switches to edit mode to show the messages when an entry can't be read", async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    await user.click(denseList())
    await user.clear(screen.getByLabelText('Station 3.1 depth (m)'))
    await user.type(screen.getByLabelText('Station 3.1 depth (m)'), 'deep')
    await user.click(smallMap())

    await user.click(saveButton())

    expect(inMapMode()).toBe(false)
    expect(screen.getByLabelText('Station 3.1 depth (m)')).toBeInvalid()
  })

  it.each([
    ['saving', 'Save segment', { onReplace: unreachable }, unreachableMessage],
    [
      'deleting',
      'Delete segment',
      { onDelete: () => Promise.resolve(new Response(null, { status: 500 })) },
      'Unable to delete segment.',
    ],
  ])(
    'shows the error in map mode when %s fails',
    async (_, button, handlers, error) => {
      const user = userEvent.setup()
      wideScreen()
      mockApi(handlers)
      await openSavedSegment()

      await user.click(screen.getByRole('button', { name: button }))

      expect(await screen.findByRole('alert')).toHaveTextContent(error)
      expect(inMapMode()).toBe(true)
      expect(saveButton()).toBeEnabled()
    },
  )

  it('deletes from map mode and returns to the project page', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()

    await user.click(screen.getByRole('button', { name: 'Delete segment' }))

    expect(
      await screen.findByRole('heading', { name: 'Crystal Cave' }),
    ).toBeInTheDocument()
  })

  it('offers no delete in map mode for a segment that is not saved yet', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()

    await user.click(smallMap())

    expect(inMapMode()).toBe(true)
    expect(saveButton()).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Delete segment' }),
    ).not.toBeInTheDocument()
  })
})
