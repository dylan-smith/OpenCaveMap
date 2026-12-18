import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { cookies, lineMarkerPlace, rems } from '../map/fixtures'
import { openShotMenu, sentWithNewLineMarker, shotMenu } from './fixtures'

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

describe('REMs on the segment entry screen', () => {
  it('adds a REM from the shot’s menu, draws it as a rectangle with its long side along the shot where it was clicked, and saves it with its type', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const clicked = await openShotMenu(user, sent)
    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add REM here' }),
    )

    // Its panel opens at once.
    expect(
      screen.getByRole('dialog', { name: 'REM on Shot 3.1' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(cookies()).toHaveLength(0)
    const [rem] = rems()
    expect(rem.tagName).toBe('rect')
    expect(rem).toHaveAttribute('data-color', 'red')
    expect(Number(rem.getAttribute('width'))).toBeGreaterThan(
      Number(rem.getAttribute('height')),
    )
    // Turned along shot 3.1, which runs north-east, so not left pointing east (see lineMarkerPlace for the angle).
    const { clientX, clientY, rotation } = lineMarkerPlace(rem)
    expect(clientX).toBeCloseTo(clicked.clientX)
    expect(clientY).toBeCloseTo(clicked.clientY)
    expect(rotation).not.toBeCloseTo(0)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject(sentWithNewLineMarker('rem'))
  })
})
