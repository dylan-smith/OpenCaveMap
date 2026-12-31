import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { wideScreen } from '../segments/fixtures'
import { shotMiddle, stations, zoomInButton } from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import { projectMap } from './fixtures'
import { openProjectMap, signedInForEachTest } from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// The centre of the drawing, at the size it has until its box is measured.
const centre = {
  clientX: expect.closeTo(200) as number,
  clientY: expect.closeTo(150) as number,
}

// Opens the project map with segment 3 selected and the drawing zoomed in until none of that segment is in view.
async function openZoomedIn(user: UserEvent) {
  // A system that asks for reduced motion, so the drawing moves at once.
  wideScreen()
  await openProjectMap(async () => jsonResponse(projectMap()))
  await user.click(screen.getByRole('combobox', { name: 'Segment' }))
  await user.click(screen.getByRole('option', { name: 'Segment 3' }))
  for (let press = 0; press < 4; press++) {
    await user.click(zoomInButton())
  }
  expect(stations()[3].clientX).toBeGreaterThan(400)
}

describe("a click on a row of the project map's list", () => {
  it('moves the drawing to its station or shot, and leaves the drawing for one in view', async () => {
    const user = userEvent.setup()
    await openZoomedIn(user)

    await user.click(screen.getByText('Shot 3.1'))
    expect(shotMiddle(2)).toEqual(centre)

    const drawn = stations()
    await user.click(screen.getByText('Station 3.1'))
    expect(stations()).toEqual(drawn)
  })

  it('moves the drawing with Enter on the row’s button too', async () => {
    const user = userEvent.setup()
    await openZoomedIn(user)

    act(() =>
      screen
        .getByRole('button', { name: 'Show Station 3.0 on the map' })
        .focus(),
    )
    await user.keyboard('{Enter}')

    expect(stations()[3]).toEqual(centre)
  })
})
