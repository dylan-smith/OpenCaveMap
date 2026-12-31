import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Map mode on the entry screen, which a saved segment opens in on a wide screen. The rest of the screen is in
// segments.spec.ts.
test.describe('Map mode', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Map mode test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('opens a saved segment in map mode, switches to edit mode and back, corrects a clicked row, and shows edit mode once the window is narrowed', async ({
    page,
    request,
  }) => {
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Main line',
      note: 'Second dive, past the restriction',
      unitSystem: 'metric',
      // Long enough that the last station's row in the form is below the fold.
      stations: [
        { depth: 3, openWater: false, stationType: 'none' },
        { depth: 7, note: 'Jump left', openWater: false, stationType: 'none' },
        { depth: 9, openWater: false, stationType: 'none' },
        { depth: 10, openWater: false, stationType: 'none' },
        { depth: 12, openWater: false, stationType: 'none' },
        { depth: 14, openWater: false, stationType: 'none' },
      ],
      shots: [
        { distance: 10, azimuth: 45, type: 'permanent' },
        { distance: 20, azimuth: 90, type: 'permanent' },
        // A jump shot, with no note, so the scan below covers the info icon that marks it.
        { distance: 15, azimuth: 120, type: 'jump' },
        { distance: 12, azimuth: 135, type: 'permanent' },
        { distance: 18, azimuth: 180, type: 'permanent' },
      ],
    })

    // The mode a saved segment opens in is what this test checks, so it goes to the page itself, and not through
    // openSegmentEntry, which would switch to the mode it is given. The window is wider than the page's column, which
    // map mode leaves.
    await page.setViewportSize({ width: 1600, height: 900 })
    await page.goto(`/projects/${projectId}/segments/${id}`)
    const readings = page.getByRole('table', { name: 'Readings' })
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    await expect(readings.getByRole('row')).toHaveCount(12)
    await expect(map.getByTestId('segment-map-station')).toHaveCount(6)
    await expect(page.getByLabel('Survey date')).toBeHidden()
    // Map mode fills the window below the app header: the segment map starts directly under the header and reaches
    // the window's right and bottom edges, and the dense list's column starts at its left edge, with only its own
    // padding before the link back and the dense list, which ends inside the window. The page doesn't scroll.
    const list = page.getByRole('group', { name: 'Edit readings' })
    const backLink = page.getByRole('link', { name: '← Back to project' })
    const expectFillsWindow = async () => {
      const { width, height } = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        height: window.innerHeight,
      }))
      const headerBox = (await page.getByRole('banner').boundingBox())!
      const mapBox = (await map.boundingBox())!
      const listBox = (await list.boundingBox())!
      expect(mapBox.y).toBeCloseTo(headerBox.y + headerBox.height, 0)
      expect(mapBox.x + mapBox.width).toBeCloseTo(width, 0)
      expect(mapBox.y + mapBox.height).toBeCloseTo(height, 0)
      expect((await backLink.boundingBox())!.x).toBeLessThanOrEqual(16)
      expect(listBox.x).toBeLessThanOrEqual(16)
      expect(listBox.y + listBox.height).toBeLessThanOrEqual(height)
      // The buttons sit clear of the dense list's bottom edge.
      const saveBox = (await page
        .getByRole('button', { name: 'Save segment' })
        .boundingBox())!
      expect(saveBox.y - (listBox.y + listBox.height)).toBeGreaterThanOrEqual(
        16,
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBeLessThanOrEqual(height)
    }
    await expectFillsWindow()
    // Nothing in the dense list, its hidden text included, is wider than it.
    expect(
      await list.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(0)
    // It keeps filling the window as the window is resized.
    await page.setViewportSize({ width: 1300, height: 700 })
    await expect(expectFillsWindow).toPass()
    await expect(
      readings
        .getByRole('row', { name: /^Shot 1\.3/ })
        .getByTestId('info-icon'),
    ).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])

    await page.getByRole('group', { name: 'Edit readings' }).click()
    await expect(page.getByLabel('Station 1.1 note')).toHaveValue('Jump left')
    await expect(readings).toBeHidden()

    // The small segment map's border darkens under the pointer, as the dense list's does, to show it is a control.
    const enlarge = page.getByRole('button', { name: 'Enlarge segment map' })
    await expect(enlarge).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0.12)')
    await enlarge.hover()
    await expect(enlarge).toHaveCSS('border-top-color', 'rgb(17, 24, 39)')
    await enlarge.click()
    await expect(readings).toBeVisible()

    // A click on a row lands on its first reading, scrolled into view, ready to correct.
    await readings.getByRole('rowheader', { name: 'Station 1.5' }).click()
    const depth = page.getByLabel('Station 1.5 depth (m)')
    await expect(depth).toBeFocused()
    await expect(depth).toBeInViewport()
    await depth.fill('15')
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    await openSegmentEntry(page, `/projects/${projectId}/segments/${id}`, 'map')
    await expect(
      readings.getByRole('row', { name: /^Station 1\.5/ }),
    ).toContainText('15 m')

    await page.setViewportSize({ width: 1100, height: 800 })
    await expect(page.getByLabel('Station 1.1 note')).toHaveValue('Jump left')
    await expect(readings).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Enlarge segment map' }),
    ).toBeHidden()
  })

  test('zooms the segment map in with its button, points at a station on it zoomed, drags it, fits it to the view again, and zooms it with the wheel without scrolling the page', async ({
    page,
    request,
  }) => {
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Straight',
      unitSystem: 'metric',
      // A straight line east, whose middle station stays in the middle of the segment map as it zooms.
      stations: Array.from({ length: 5 }, () => ({
        depth: 5,
        openWater: false,
        stationType: 'none',
      })),
      shots: Array.from({ length: 4 }, () => ({
        distance: 10,
        azimuth: 90,
        type: 'permanent',
      })),
    })

    await openSegmentEntry(page, `/projects/${projectId}/segments/${id}`, 'map')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const stations = map.getByTestId('segment-map-station')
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
    await expect(stations).toHaveCount(5)
    const fitted = await positions()
    const fittedSpread = await spread()
    const zoomIn = page.getByRole('button', { name: 'Zoom in' })
    const zoomOut = page.getByRole('button', { name: 'Zoom out' })
    const fit = page.getByRole('button', { name: 'Fit to view' })
    await expect(zoomOut).toBeDisabled()
    await expect(fit).toBeDisabled()

    await zoomIn.click()

    // The buttons are for the view the segment map moves to, at once. The stations move, over about 200 ms, until
    // each is 1.5 times as far from the drawing's centre as it was fitted.
    await expect(zoomOut).toBeEnabled()
    await expect(fit).toBeEnabled()
    const [, , drawingWidth, drawingHeight] = (await map.getAttribute(
      'viewBox',
    ))!
      .split(' ')
      .map(Number)
    const centre = [drawingWidth / 2, drawingHeight / 2]
    await expect
      .poll(positions)
      .toEqual(
        fitted.map((point) =>
          point.map((at, axis) =>
            expect.closeTo(centre[axis] + (at - centre[axis]) * 1.5, 6),
          ),
        ),
      )
    await expect(page.getByRole('tooltip')).toHaveText('Zoom in')
    await page.mouse.move(0, 0)
    await expect(page.getByRole('tooltip')).toBeHidden()

    // A station keeps its size and hover area zoomed, so pointing at it highlights its row. Station 1.1 has moved out
    // from the middle, so where it was fitted is nowhere near the pointer.
    await expect(stations.nth(1)).toHaveAttribute('r', '5')
    await stations.nth(1).hover()
    await expect(
      page
        .getByRole('table', { name: 'Readings' })
        .getByTestId('segment-row')
        .filter({ hasText: 'Station 1.1' }),
    ).toHaveAttribute('data-highlighted')
    // The segment map's own tooltip is hidden from assistive technology.
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])

    // A drag pans the segment map by the distance dragged, a pixel to a unit of the drawing. The segment is a line with
    // no height, so it stays centred up and down. The drag carries on with the pointer outside the segment map, above
    // it, and stops once the segment's east end reaches the drawing's centre, clear of the buttons in its corner.
    // Released there, it ends: the pointer back over the segment map moves nothing.
    const mapBox = (await map.boundingBox())!
    const middle = {
      x: mapBox.x + mapBox.width / 2,
      y: mapBox.y + mapBox.height / 2,
    }
    const zoomed = await positions()
    await page.mouse.move(middle.x, middle.y)
    await page.mouse.down()
    await page.mouse.move(middle.x - 40, middle.y + 30, { steps: 5 })
    await expect
      .poll(positions)
      .toEqual(zoomed.map(([x, y]) => [expect.closeTo(x - 40, 0), y]))
    const above = mapBox.y - 10
    await page.mouse.move(middle.x - 40, above, { steps: 5 })
    await page.mouse.move(middle.x - 100, above, { steps: 5 })
    await expect
      .poll(positions)
      .toEqual(zoomed.map(([x, y]) => [expect.closeTo(x - 100, 0), y]))
    await page.mouse.move(5, above, { steps: 5 })
    await expect
      .poll(async () => (await positions())[4][0])
      .toBeCloseTo(drawingWidth / 2, 0)
    await page.mouse.up()
    const released = await positions()
    await page.mouse.move(middle.x, middle.y, { steps: 5 })
    expect(await positions()).toEqual(released)

    // "Fit to view" pans and zooms back in one movement.
    await fit.click()
    await expect(fit).toBeDisabled()
    await expect.poll(positions).toEqual(fitted)

    // The wheel zooms about the point under the pointer, and never scrolls the page, which is made taller than the
    // window so that a wheel left to the browser would.
    await page.evaluate(() => {
      document.body.style.paddingBottom = '2000px'
    })
    const centreOf = async (index: number) => {
      const box = (await stations.nth(index).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const pointer = await centreOf(1)
    await page.mouse.move(pointer.x, pointer.y)
    await page.mouse.wheel(0, -100)
    await expect.poll(spread).toBeCloseTo(fittedSpread * 1.2)
    // The line runs east, so it is across that the station could move from under the pointer.
    expect((await centreOf(1)).x).toBeCloseTo(pointer.x, 0)
    // Turned down past the fitted view, where it can zoom no further.
    await page.mouse.wheel(0, 100)
    await page.mouse.wheel(0, 100)
    await expect(fit).toBeDisabled()
    // A wheel doesn't wait for the page to scroll, so the scroll is read after a moment, which the same wheel beside
    // the segment map shows is long enough for it to scroll the page.
    const scrolledAfterAMoment = () =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) =>
            setTimeout(() => resolve(window.scrollY), 500),
          ),
      )
    expect(await scrolledAfterAMoment()).toBe(0)
    await page.mouse.move(5, 5)
    await page.mouse.wheel(0, 100)
    expect(await scrolledAfterAMoment()).toBeGreaterThan(0)
  })

  test('marks a shot as a jump shot from the segment map, and saves it so', async ({
    page,
    request,
  }) => {
    // A straight line east, whose second shot is a permanent shot.
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Straight',
      unitSystem: 'metric',
      stations: Array.from({ length: 3 }, () => ({
        depth: 5,
        openWater: false,
        stationType: 'none',
      })),
      shots: Array.from({ length: 2 }, () => ({
        distance: 10,
        azimuth: 90,
        type: 'permanent',
      })),
    })
    const entry = `/projects/${projectId}/segments/${id}`

    await openSegmentEntry(page, entry, 'map')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const shot = map.getByTestId('segment-map-shot').nth(1)
    const box = (await shot.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

    const menu = page.getByRole('menu', { name: 'Shot 1.2' })
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Mark as jump shot',
      'Add arrow here',
      'Add cookie here',
      'Add REM here',
    ])
    // The menu fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiPopover-paper')).toHaveCSS('opacity', '1')
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
    // The open menu is the keyboard's, from its one item.
    await page.keyboard.press('Enter')
    await expect(menu).toBeHidden()
    await expect(shot).toHaveAttribute('stroke-dasharray')

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    await openSegmentEntry(page, entry, 'map')
    await expect(shot).toHaveAttribute('stroke-dasharray')
    await expect(
      map.getByTestId('segment-map-shot').nth(0),
    ).not.toHaveAttribute('stroke-dasharray')
  })

  test('scrolls the dense list, and not the page, to the row of a station pointed at on the segment map', async ({
    page,
    request,
  }) => {
    // A straight line of 40 stations, too many rows for the dense list's column to show at once.
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Long line',
      unitSystem: 'metric',
      stations: Array.from({ length: 40 }, () => ({
        depth: 5,
        openWater: false,
        stationType: 'none',
      })),
      shots: Array.from({ length: 39 }, () => ({
        distance: 10,
        azimuth: 90,
        type: 'permanent',
      })),
    })

    await openSegmentEntry(page, `/projects/${projectId}/segments/${id}`, 'map')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const lastRow = page
      .getByRole('table', { name: 'Readings' })
      .getByTestId('segment-row')
      .filter({ hasText: 'Station 1.39' })
    await expect(lastRow).not.toBeInViewport()

    await map.getByTestId('segment-map-station').last().hover()

    // All of it, not cut by a part of a pixel at the list's edge.
    await expect(lastRow).toBeInViewport({ ratio: 1 })
    await expect(lastRow).toHaveAttribute('data-highlighted')
    await expect(map.getByTestId('segment-map-station').last()).toHaveAttribute(
      'data-highlighted',
    )
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect(page.getByText('Station 1.39 · 5 m')).toBeVisible()
  })
})
