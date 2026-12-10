import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import { mockApi, wideScreen } from '../fixtures'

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

// Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2. On a wide screen it opens in map mode.
async function openSavedSegment() {
  wideScreen()
  mockApi()
  renderAt('/projects/7/segments/12')
  await screen.findByRole('heading', { name: 'Segment 3' })
}

const inMapMode = () =>
  screen.queryByRole('table', { name: 'Readings' }) !== null &&
  screen.queryByLabelText('Name') === null

// The dense list's row for a station or shot, found by its label.
const denseRow = (label: string) =>
  screen.getByRole('rowheader', { name: label })

describe('a click on the dense list in map mode', () => {
  it("opens edit mode with the cursor in a station's depth when its row is clicked", async () => {
    const user = userEvent.setup()
    await openSavedSegment()

    await user.click(denseRow('Station 3.1'))

    expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveFocus()
  })

  it("opens edit mode with the cursor in a shot's distance when a reading on its row is clicked", async () => {
    const user = userEvent.setup()
    await openSavedSegment()

    await user.click(screen.getByText('8.13 m'))

    expect(screen.getByLabelText('Shot 3.2 distance (m)')).toHaveFocus()
  })

  it('opens edit mode at the top with nothing focused when the line with the date and name is clicked', async () => {
    const user = userEvent.setup()
    await openSavedSegment()

    await user.click(screen.getByText('2026-11-21 · Side passage · Silty'))

    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(document.body).toHaveFocus()
  })

  it('stays in map mode, with the text selected, when the click ends a drag that selects text', async () => {
    const user = userEvent.setup()
    await openSavedSegment()
    const note = screen.getByText('Restriction')

    await user.pointer([
      { keys: '[MouseLeft>]', target: note, offset: 0 },
      { target: note, offset: 5 },
      { keys: '[/MouseLeft]', target: note },
    ])

    expect(inMapMode()).toBe(true)
    expect(document.getSelection()?.toString()).toBe('Restr')
  })
})
