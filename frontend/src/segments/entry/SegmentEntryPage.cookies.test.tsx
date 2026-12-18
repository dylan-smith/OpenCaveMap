import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { fill } from '../../test/fill'
import { arrows, cookies, lineMarkerPlace, mapDrawing } from '../map/fixtures'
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

const panel = () => screen.getByRole('dialog', { name: 'Cookie on Shot 3.1' })

describe('cookies on the segment entry screen', () => {
  it('adds a cookie from the shot’s menu, draws it as a circle where the shot was clicked, and saves it with its type', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const clicked = await openShotMenu(user, sent)

    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add cookie here' }),
    )

    // Its panel opens at once.
    expect(panel()).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(arrows()).toHaveLength(0)
    const [cookie] = cookies()
    expect(cookie.tagName).toBe('circle')
    expect(cookie).toHaveAttribute('data-color', 'red')
    const { clientX, clientY } = lineMarkerPlace(cookie)
    expect(clientX).toBeCloseTo(clicked.clientX)
    expect(clientY).toBeCloseTo(clicked.clientY)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject(sentWithNewLineMarker('cookie'))
  })

  it('offers no direction in a cookie’s panel, and changes the cookie as its color and note change, as its tooltip shows', async () => {
    const user = userEvent.setup()
    const clicked = await openShotMenu(user)
    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add cookie here' }),
    )

    expect(within(panel()).queryByText('Direction')).toBeNull()
    expect(within(panel()).queryAllByRole('radio')).toHaveLength(0)
    await user.click(within(panel()).getByRole('combobox', { name: 'Color' }))
    await user.click(screen.getByRole('option', { name: 'Yellow' }))
    await fill(user, within(panel()).getByLabelText('Note'), 'Exit')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(cookies()[0]).toHaveAttribute('data-color', 'yellow')
    await user.pointer({ target: mapDrawing(3), coords: clicked })
    expect(screen.getByText('Yellow cookie · Shot 3.1 · Exit')).toBeVisible()
  })
})
