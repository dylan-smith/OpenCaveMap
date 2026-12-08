import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import { rejected } from '../fixtures'
import { checkbox, mockImportApi, openList, ticked } from './fixtures'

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

function dateField(name: string) {
  return screen.getByLabelText(`Survey date of ${name}`)
}

describe('correcting a recording’s date', () => {
  it('starts each row’s date field from the recording’s date, or blank', async () => {
    mockImportApi()

    await openList()

    expect(dateField('B01')).toHaveValue('')
    expect(dateField('B03')).toHaveValue('2026-03-06')
    expect(dateField('B52')).toHaveValue('2026-11-09')
  })

  it('lets a row with no date be ticked once it is given one, and imports it with that date', async () => {
    let sent: [string, FormDataEntryValue][] = []
    mockImportApi((form) => {
      sent = [...form.entries()]
      return Promise.resolve(jsonResponse([]))
    })

    const { user, router } = await openList()
    await user.type(dateField('B01'), '2026-02-14')

    expect(checkbox('B01')).toBeEnabled()
    expect(screen.queryByText('Needs a survey date')).not.toBeInTheDocument()
    await user.click(checkbox('B01'))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/7')
    })
    expect(sent.slice(1)).toEqual([
      ['recordings[0].position', '0'],
      ['recordings[0].surveyDate', '2026-02-14'],
    ])
  })

  it('unticks and disables a ticked row whose date is cleared', async () => {
    mockImportApi()

    const { user } = await openList()
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    await user.clear(dateField('B03'))

    expect(ticked()).toEqual(['Import B52'])
    expect(checkbox('B03')).toBeDisabled()
    expect(checkbox('B03')).toHaveAccessibleDescription('Needs a survey date')
  })

  it('shows a refused date’s message on its row, with the ticks and dates kept', async () => {
    mockImportApi(() =>
      rejected({
        'recordings[1].surveyDate': ['Survey date must be in the past.'],
      }),
    )

    const { user } = await openList()
    await user.clear(dateField('B52'))
    await user.type(dateField('B52'), '2099-01-01')
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    await user.click(screen.getByRole('button', { name: 'Import' }))

    const b52 = screen.getByRole('row', { name: /B52/ })
    expect(
      await within(b52).findByText('Survey date must be in the past.'),
    ).toBeInTheDocument()
    expect(ticked()).toEqual(['Import B03', 'Import B52'])
    expect(dateField('B52')).toHaveValue('2099-01-01')
  })
})
