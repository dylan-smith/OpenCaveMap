import type { CDPSession, Locator, Page } from '@playwright/test'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Touch on the segment map in map mode, on a touch screen (the chromium-touch project in playwright.config.ts). The
// route tests show what the segment map does with the pointer events a touch makes. These show what only the browser
// does: whether a finger that lands on a station's dot or a shot's line still pans, and whether the page scrolls under
// it. Playwright has no gesture of more than one finger, so the touches are sent through the browser's debugging
// protocol, which takes them through the browser's own input handling, touch-action included.

type Point = { x: number; y: number }

// Sends the fingers on the screen, in pixels in the window: each with an id of its place in the list.
async function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  fingers: Point[],
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: fingers.map(({ x, y }, id) => ({ x, y, id })),
  })
}

// Puts fingers down at from, moves each in steps to its place in to, and lifts them.
async function drag(cdp: CDPSession, from: Point[], to: Point[], steps = 5) {
  await touch(cdp, 'touchStart', from)
  for (let step = 1; step <= steps; step++) {
    await touch(
      cdp,
      'touchMove',
      from.map((start, finger) => ({
        x: start.x + ((to[finger].x - start.x) * step) / steps,
        y: start.y + ((to[finger].y - start.y) * step) / steps,
      })),
    )
  }
  await touch(cdp, 'touchEnd', [])
}

function moved(point: Point, x: number, y: number) {
  return { x: point.x + x, y: point.y + y }
}

async function centreOf(locator: Locator) {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// What a finger at the point lands on: a station's dot, a shot's line, or the drawing itself.
function landsOn(page: Page, { x, y }: Point) {
  return page.evaluate(
    ([x, y]) => {
      const element = document.elementFromPoint(x, y)
      return element?.getAttribute('data-testid') ?? element?.tagName
    },
    [x, y],
  )
}

// The page's scroll position after a moment, as a touch doesn't wait for the page to scroll.
function scrolledAfterAMoment(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) =>
        setTimeout(() => resolve(window.scrollY), 500),
      ),
  )
}

test.describe('Map mode by touch', () => {
  let projectId: number
  let segmentId: number

  test.beforeEach(async ({ request }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `Map mode touch test project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    projectId = ((await response.json()) as { id: number }).id
    // A straight line east, whose middle station stays in the middle of the segment map as it zooms.
    const created = await request.post(
      `${projectsApiUrl}/${projectId}/segments`,
      {
        data: {
          surveyDate: '2026-11-21',
          name: 'Straight',
          unitSystem: 'metric',
          stations: Array.from({ length: 5 }, () => ({ depth: 5 })),
          shots: Array.from({ length: 4 }, () => ({
            distance: 10,
            azimuth: 90,
            type: 'permanent',
          })),
        },
      },
    )
    expect(created.ok()).toBe(true)
    segmentId = ((await created.json()) as { id: number }).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  async function openMap(page: Page) {
    await openSegmentEntry(
      page,
      `/projects/${projectId}/segments/${segmentId}`,
      'map',
    )
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const stations = map.getByTestId('segment-map-station')
    await expect(stations).toHaveCount(5)
    const positions = () =>
      stations.evaluateAll((circles) =>
        circles.map((circle) => [
          Number(circle.getAttribute('cx')),
          Number(circle.getAttribute('cy')),
        ]),
      )
    const spread = async () => {
      const [[x1, y1], [x2, y2]] = await positions()
      return Math.hypot(x2 - x1, y2 - y1)
    }
    return { map, stations, positions, spread }
  }

  test('pans the zoomed segment map with a finger that starts on empty space, a station’s dot or a shot’s line, and never scrolls the page', async ({
    page,
  }) => {
    const { map, stations, positions, spread } = await openMap(page)
    const fittedSpread = await spread()
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(spread).toBeCloseTo(fittedSpread * 1.5)
    // Taller than the window, so that a touch left to the browser would scroll the page.
    await page.evaluate(() => {
      document.body.style.paddingBottom = '2000px'
    })
    const cdp = await page.context().newCDPSession(page)

    // Each drag moves the finger up, which would scroll the page, and across, which pans the segment map: it is a line
    // with no height, so it stays centred up and down.
    const starts = {
      'empty space': async () => moved(await centreOf(map), 0, -60),
      'a station’s dot': () => centreOf(stations.nth(1)),
      'a shot’s line': () =>
        centreOf(map.getByTestId('segment-map-shot').nth(2)),
    }
    const landsOnExpected = {
      'empty space': 'svg',
      'a station’s dot': 'segment-map-station',
      'a shot’s line': 'segment-map-shot',
    }
    let across = -40
    for (const [start, at] of Object.entries(starts)) {
      const from = await at()
      expect(await landsOn(page, from), start).toBe(
        landsOnExpected[start as keyof typeof starts],
      )
      const before = await positions()
      await drag(cdp, [from], [moved(from, across, -60)])
      await expect
        .poll(positions, { message: `a drag from ${start}` })
        .toEqual(before.map(([x, y]) => [expect.closeTo(x + across, 0), y]))
      // Back and forth, so the segment never reaches the edge, where it would stop.
      across = -across
    }
    expect(await scrolledAfterAMoment(page)).toBe(0)

    // The same touch beside the segment map scrolls the page, which shows the moment is long enough for it to.
    const beside = { x: 20, y: 780 }
    await drag(cdp, [beside], [moved(beside, 0, -300)], 10)
    expect(await scrolledAfterAMoment(page)).toBeGreaterThan(0)
  })

  test('zooms the segment map as two fingers spread, about the point between them', async ({
    page,
  }) => {
    const { stations, spread } = await openMap(page)
    const fittedSpread = await spread()
    const middle = await centreOf(stations.nth(2))
    const cdp = await page.context().newCDPSession(page)

    await drag(
      cdp,
      [moved(middle, -30, 0), moved(middle, 30, 0)],
      [moved(middle, -60, 0), moved(middle, 60, 0)],
    )

    await expect.poll(spread).toBeCloseTo(fittedSpread * 2, 0)
    const after = await centreOf(stations.nth(2))
    expect(after.x).toBeCloseTo(middle.x, 0)
    expect(after.y).toBeCloseTo(middle.y, 0)
    await expect(
      page.getByRole('button', { name: 'Fit to view' }),
    ).toBeEnabled()
  })
})
