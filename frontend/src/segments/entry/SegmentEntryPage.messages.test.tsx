import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { trackEvent, trackException } from '../../telemetry'
import { jsonResponse } from '../../test/mockFetch'
import { mockApi, openNewSegment, rejected, rejectedSegment } from '../fixtures'
import { fill } from '../../test/fill'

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

describe('messages on the segment entry screen', () => {
  it('says the segment could not be saved when the API rejects it, and keeps what was typed', async () => {
    const user = userEvent.setup()
    mockApi({ onCreate: () => rejected() })
    await openNewSegment()

    await fill(user, screen.getByLabelText('Name'), 'Main line')
    await fill(user, screen.getByLabelText('Station 4.0 depth (m)'), '3')
    await user.click(
      screen.getByRole('button', { name: 'Add shot and station' }),
    )
    await fill(user, screen.getByLabelText('Shot 4.2 azimuth (°)'), '90')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This segment couldn't be saved. 1 field needs fixing.",
    )
    expect(screen.getByLabelText('Name')).toHaveValue('Main line')
    expect(screen.getByLabelText('Station 4.0 depth (m)')).toHaveValue('3')
    expect(screen.getByLabelText('Shot 4.2 azimuth (°)')).toHaveValue('90')
    expect(
      screen.getByRole('heading', { name: 'Segment 4' }),
    ).toBeInTheDocument()
    expect(trackException).not.toHaveBeenCalled()
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('shows each message beside its field and marks the field invalid, with a summary', async () => {
    const user = userEvent.setup()
    mockApi({ onCreate: () => rejected(rejectedSegment) })
    await openNewSegment()

    await user.click(
      screen.getByRole('button', { name: 'Add shot and station' }),
    )
    await fill(user, screen.getByLabelText('Name'), 'Main line')
    await fill(user, screen.getByLabelText('Station 4.0 depth (m)'), '3')
    await fill(user, screen.getByLabelText('Station 4.0 note'), 'Line arrow')
    await fill(user, screen.getByLabelText('Shot 4.1 distance (m)'), '12.5')
    await fill(user, screen.getByLabelText('Shot 4.2 distance (m)'), '0')
    await fill(user, screen.getByLabelText('Shot 4.2 azimuth (°)'), '400')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('4 fields need fixing.')
    expect(summary).toHaveTextContent('A segment needs at least two stations.')

    const invalid = [
      ['Segment note', 'Note must be 2000 characters or fewer.'],
      ['Station 4.1 depth (m)', 'Depth is required.'],
      ['Shot 4.2 distance (m)', 'Distance must be more than zero.'],
      ['Shot 4.2 azimuth (°)', 'Azimuth must be from 0 to 360.'],
    ] as const
    for (const [name, message] of invalid) {
      const field = screen.getByLabelText(name)
      expect(field).toBeInvalid()
      expect(field).toHaveAccessibleDescription(message)
    }
    for (const name of [
      'Name',
      'Station 4.0 depth (m)',
      'Shot 4.1 distance (m)',
      'Shot 4.1 azimuth (°)',
      'Station 4.2 depth (m)',
    ]) {
      expect(screen.getByLabelText(name)).toBeValid()
    }

    expect(screen.getByLabelText('Name')).toHaveValue('Main line')
    expect(screen.getByLabelText('Station 4.0 depth (m)')).toHaveValue('3')
    expect(screen.getByLabelText('Station 4.0 note')).toHaveValue('Line arrow')
    expect(screen.getByLabelText('Shot 4.1 distance (m)')).toHaveValue('12.5')
    expect(screen.getByLabelText('Shot 4.2 distance (m)')).toHaveValue('0')
    expect(screen.getByLabelText('Shot 4.2 azimuth (°)')).toHaveValue('400')
    expect(screen.getByLabelText('Station 4.2 depth (m)')).toHaveValue('')
    expect(trackException).not.toHaveBeenCalled()
  })

  // What is a number is in segmentDraft.test.ts, and each reading's message, and that the summary goes with the last
  // message, are in messages.test.ts.
  it('says beside its field that a reading is not a number, without sending the segment, and saves once it is one', async () => {
    const user = userEvent.setup()
    const onCreate = vi.fn((body: unknown) =>
      Promise.resolve(jsonResponse(body, 201)),
    )
    mockApi({ onCreate })
    await openNewSegment()

    await fill(user, screen.getByLabelText('Station 4.0 depth (m)'), 'deep')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This segment couldn't be saved. 1 field needs fixing.",
    )
    const depth = screen.getByLabelText('Station 4.0 depth (m)')
    expect(depth).toBeInvalid()
    expect(depth).toHaveAccessibleDescription(
      'Depth must be a number, such as 12.5.',
    )
    expect(depth).toHaveValue('deep')
    expect(onCreate).not.toHaveBeenCalled()
    expect(trackException).not.toHaveBeenCalled()

    await fill(user, depth, '3')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    await screen.findByRole('heading', { name: 'Crystal Cave' })
    expect(onCreate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        stations: [
          {
            id: null,
            depth: 3,
            note: '',
            openWater: false,
            stationType: 'none',
          },
          {
            id: null,
            depth: null,
            note: '',
            openWater: false,
            stationType: 'none',
          },
        ],
      }),
    )
  })

  it('keeps each message on the row it was reported for when rows are added', async () => {
    const user = userEvent.setup()
    mockApi({ onCreate: () => rejected(rejectedSegment) })
    await openNewSegment()
    await user.click(
      screen.getByRole('button', { name: 'Add shot and station' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    await screen.findByRole('alert')

    await user.click(
      screen.getByRole('button', { name: 'Add shot and station' }),
    )

    expect(
      screen.getByLabelText('Station 4.1 depth (m)'),
    ).toHaveAccessibleDescription('Depth is required.')
    expect(screen.getByLabelText('Shot 4.2 distance (m)')).toBeInvalid()
    expect(screen.getByLabelText('Shot 4.3 distance (m)')).toBeValid()
    expect(screen.getByLabelText('Station 4.3 depth (m)')).toBeValid()
  })

  // A depth also clears the distance of each shot to or from its station (see fieldsChangedAtStation).
  it("clears a field's message when that field is changed", async () => {
    const user = userEvent.setup()
    mockApi({ onCreate: () => rejected(rejectedSegment) })
    await openNewSegment()
    await user.click(
      screen.getByRole('button', { name: 'Add shot and station' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    const summary = await screen.findByRole('alert')

    await fill(user, screen.getByLabelText('Station 4.1 depth (m)'), '7')
    await fill(user, screen.getByLabelText('Shot 4.2 azimuth (°)'), '90')

    for (const name of [
      'Station 4.1 depth (m)',
      'Shot 4.2 distance (m)',
      'Shot 4.2 azimuth (°)',
    ]) {
      const field = screen.getByLabelText(name)
      expect(field).toBeValid()
      expect(field).not.toHaveAccessibleDescription()
    }
    expect(screen.getByLabelText('Segment note')).toBeInvalid()
    expect(summary).toHaveTextContent('1 field needs fixing.')
  })

  it('shows a message the screen has no field for in the summary', async () => {
    const user = userEvent.setup()
    mockApi({
      onCreate: () => rejected({ 'stations[5].depth': ['Depth is required.'] }),
    })
    await openNewSegment()

    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Depth is required.')
    expect(summary).not.toHaveTextContent('need fixing')
  })
})
