import AxeBuilder from '@axe-core/playwright'
import type { APIRequestContext } from '@playwright/test'
import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// The project map: every segment of a project drawn on one page, and connecting them there, through the real API.
test.describe('Project map', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Project map test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  // Adds segment 1, heading east, and segment 2, heading north, each one shot of 12 m from a station at the depth given
  // to one 1 m deeper, and returns them as saved.
  async function postTwoSegments(
    request: APIRequestContext,
    [firstDepth, secondDepth]: [number, number],
  ) {
    const post = (azimuth: number, depth: number) =>
      postSegment(request, projectId, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        stations: [
          { depth, openWater: false, stationType: 'none' },
          { depth: depth + 1, openWater: false, stationType: 'none' },
        ],
        shots: [{ distance: 12, azimuth, type: 'permanent' }],
      })
    return [await post(90, firstDepth), await post(0, secondDepth)]
  }

  test('opens from the project page, draws every segment, and opens a segment from a station, with no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      unitSystem: 'metric',
      stations: [
        { depth: 3, openWater: true, stationType: 'none' },
        { depth: 7, openWater: false, stationType: 't' },
        { depth: 9, openWater: false, stationType: 'endOfLine' },
      ],
      shots: [
        { distance: 12.5, azimuth: 45, type: 'permanent' },
        { distance: 8, azimuth: 300, type: 'jump' },
      ],
    })
    const second = await postSegment(request, projectId, {
      surveyDate: '2026-11-22',
      unitSystem: 'metric',
      stations: [
        { depth: 9, openWater: false, stationType: 'none' },
        { depth: 12, openWater: false, stationType: 'none' },
      ],
      shots: [{ distance: 20, azimuth: 180, type: 'permanent' }],
    })

    await page.goto(`/projects/${projectId}`)
    await page.getByRole('link', { name: 'Map', exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/map$`))
    const map = page.getByRole('img', { name: 'Project map' })
    await expect(map.getByTestId('segment-map-station')).toHaveCount(5)
    await expect(map.getByTestId('segment-map-shot')).toHaveCount(3)
    await expect(
      page.getByRole('group', { name: 'Readings of segment 1' }),
    ).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    // Segment 2's last station. The drawing takes the click, not the dot, so it is clicked where the dot is.
    const dot = (await map
      .getByTestId('segment-map-station')
      .nth(4)
      .boundingBox())!
    await page.mouse.click(dot.x + dot.width / 2, dot.y + dot.height / 2)
    const menu = page.getByRole('dialog', { name: 'Station 2.1' })
    await expect(menu).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await menu.getByRole('menuitem', { name: 'Open segment' }).click()
    await expect(page).toHaveURL(
      new RegExp(`/projects/${projectId}/segments/${second.id}$`),
    )
  })

  test('scrolls a long segment’s readings beside the drawing, which stays in view, and its open selector has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const shots = 60
    await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      unitSystem: 'metric',
      stations: Array.from({ length: shots + 1 }, () => ({
        depth: 9,
        openWater: false,
        stationType: 'none' as const,
      })),
      shots: Array.from({ length: shots }, (_, index) => ({
        distance: 12,
        azimuth: index * 3,
        type: 'permanent' as const,
      })),
    })

    await page.goto(`/projects/${projectId}/map`)
    const map = page.getByRole('img', { name: 'Project map' })
    const lastRow = page.getByRole('row', { name: /^Station 1\.60/ })
    await expect(lastRow).not.toBeInViewport()
    const drawn = await map.boundingBox()

    // From the keyboard, which the list takes focus for.
    await page.getByRole('group', { name: 'Readings of segment 1' }).focus()
    await page.keyboard.press('End')

    await expect(lastRow).toBeInViewport()
    expect(await map.boundingBox()).toEqual(drawn)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    await page.getByRole('combobox', { name: 'Segment' }).click()
    await expect(page.getByRole('option')).toHaveCount(1)
    // The menu fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiMenu-paper')).toHaveCSS('opacity', '1')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })

  test('leaves the selector and the list out on a phone-width screen, where the drawing has the width, down to the bottom of the window, and its menus, with no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    await postTwoSegments(request, [5, 5])
    const map = page.getByRole('img', { name: 'Project map' })
    const selector = page.getByRole('combobox', { name: 'Segment' })
    const list = page.getByRole('group', { name: 'Readings of segment 1' })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/projects/${projectId}/map`)

    await expect(map.getByTestId('segment-map-station')).toHaveCount(4)
    await expect(
      page.getByRole('heading', { name: 'Project map' }),
    ).toBeInViewport({ ratio: 1 })
    await expect(
      page.getByRole('link', { name: '← Back to project' }),
    ).toBeInViewport({ ratio: 1 })
    await expect(selector).toBeHidden()
    await expect(list).toBeHidden()
    const drawn = (await map.boundingBox())!
    expect(drawn).toMatchObject({ x: 0, width: 390 })
    expect(drawn.y + drawn.height).toBeCloseTo(844, 0)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    const shot = (await map
      .getByTestId('segment-map-shot')
      .first()
      .boundingBox())!
    await page.mouse.click(shot.x + shot.width / 2, shot.y + shot.height / 2)
    await expect(page.getByRole('menu', { name: 'Shot 1.1' })).toBeVisible()
    await page.keyboard.press('Escape')

    // The narrowest screen that has the list.
    await page.setViewportSize({ width: 600, height: 844 })
    await expect(selector).toBeVisible()
    await expect(list).toBeVisible()
  })

  test('connects a station of one segment to one of another, by pointer and by keyboard, keeps the connection after a reload, and removes it from its spot’s menu', async ({
    page,
    request,
  }) => {
    await postTwoSegments(request, [5, 5])
    const map = page.getByRole('img', { name: 'Project map' })
    const labels = map.getByTestId('project-map-spot-label')
    const spot = page.getByRole('button', { name: 'Station 1.1 / 2.0' })

    await test.step('opens with the two segments apart', async () => {
      await page.goto(`/projects/${projectId}/map`)
      await expect(map.getByTestId('segment-map-station')).toHaveCount(4)
      await expect(labels).toHaveCount(0)
    })

    await test.step('starts connecting from station 1.1, pressed with the pointer', async () => {
      const station = (await map
        .getByTestId('segment-map-station')
        .nth(1)
        .boundingBox())!
      await page.mouse.click(
        station.x + station.width / 2,
        station.y + station.height / 2,
      )
      const menu = page.getByRole('menu', { name: 'Station 1.1' })
      await expect(menu).toBeVisible()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await menu.getByRole('menuitem', { name: 'Connect to…' }).click()
      await expect(page.getByRole('status')).toBeVisible()
      await expect(map.getByTestId('project-map-dimmed-segment')).toHaveCount(1)
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })

    await test.step('connects station 2.0, pressed from the keyboard, and keeps the connection after a reload', async () => {
      await page
        .getByRole('button', { name: 'Station 2.0', exact: true })
        .focus()
      await page.keyboard.press('Enter')

      await expect(labels).toHaveText(['1.1 / 2.0'])
      await expect(page.getByRole('status')).toHaveCount(0)
      await page.reload()
      await expect(labels).toHaveText(['1.1 / 2.0'])
    })

    await test.step('leaves the drawing where it is when the keyboard focuses the spot past its edge', async () => {
      // Zoomed in until the connected spot is past the drawing's right edge.
      const drawn = (await map.boundingBox())!
      for (let press = 0; press < 3; press++) {
        await page.getByRole('button', { name: 'Zoom in' }).click()
      }
      await expect
        .poll(async () => (await spot.boundingBox())!.x)
        .toBeGreaterThan(drawn.x + drawn.width + 50)
      await spot.focus()
      expect(await map.boundingBox()).toEqual(drawn)
    })

    await test.step('removes the connection from the spot’s menu, with the spot back in view, and keeps it removed after a reload', async () => {
      const drawn = (await map.boundingBox())!
      await page.getByRole('button', { name: 'Fit to view' }).click()
      await expect
        .poll(async () => (await spot.boundingBox())!.x)
        .toBeLessThan(drawn.x + drawn.width)

      await spot.focus()
      await page.keyboard.press('Enter')
      const spotMenu = page.getByRole('menu', { name: 'Station 1.1 / 2.0' })
      await expect(spotMenu).toBeVisible()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await spotMenu
        .getByRole('menuitem', { name: 'Remove connection to 2.0' })
        .click()

      await expect(labels).toHaveCount(0)
      await page.reload()
      await expect(map.getByTestId('segment-map-station')).toHaveCount(4)
      await expect(labels).toHaveCount(0)
    })
  })

  test('adds an arrow and an unsurveyed line to a shot and marks a connected point as a T, and shows them after a reload, on the project map and on the segments’ pages', async ({
    page,
    request,
  }) => {
    const [first, second] = await postTwoSegments(request, [5, 6])
    const connected = await request.post(
      `${projectsApiUrl}/${projectId}/connections`,
      {
        data: {
          stationId: first.stations[1].id,
          otherStationId: second.stations[0].id,
        },
      },
    )
    expect(connected.ok()).toBe(true)
    // The "T" a drawing has beside each station marked as one.
    const labels = page.getByTestId('segment-map-station-label')
    const arrows = page.getByTestId('segment-map-arrow')
    const unsurveyedLines = page.getByTestId('segment-map-unsurveyed-line')

    await page.goto(`/projects/${projectId}/map`)
    // The middle of shot 1.1. The drawing takes the click, not the line, so it is clicked where the line is.
    const shot = (await page
      .getByTestId('segment-map-shot')
      .first()
      .boundingBox())!
    await page.mouse.click(shot.x + shot.width / 2, shot.y + shot.height / 2)
    await page.getByRole('menuitem', { name: 'Add arrow here' }).click()
    const panel = page.getByRole('dialog', { name: 'Arrow on Shot 1.1' })
    await expect(arrows).toHaveCount(1)
    // The menu fades out as the panel fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiPopover-paper')).toHaveCount(1)
    await expect(page.locator('.MuiPopover-paper')).toHaveCSS('opacity', '1')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await panel.getByLabel('Note').fill('Exit')
    const noted = page.waitForResponse(
      (response) => response.request().method() === 'PUT',
    )
    await page.keyboard.press('Escape')
    expect((await noted).ok()).toBe(true)
    await expect(panel).toHaveCount(0)

    // An unsurveyed line that starts north of the middle of shot 1.1 and heads north.
    await page.getByRole('button', { name: 'Add unsurveyed line' }).click()
    const middle = shot.x + shot.width / 2
    await page.mouse.click(middle, shot.y - 60)
    await page.mouse.move(middle, shot.y - 100)
    const added = page.waitForResponse(
      (response) => response.request().method() === 'POST',
    )
    await page.mouse.click(middle, shot.y - 100)
    await expect(unsurveyedLines).toHaveCount(1)
    expect((await added).ok()).toBe(true)

    await page
      .getByRole('button', { name: 'Station 1.1 / 2.0', exact: true })
      .focus()
    await page.keyboard.press('Enter')
    const saved = page.waitForResponse(
      (response) => response.request().method() === 'PUT',
    )
    await page.getByRole('menuitem', { name: 'Mark as T' }).click()
    await expect(labels).toHaveText(['T'])
    expect((await saved).ok()).toBe(true)

    await page.reload()
    await expect(labels).toHaveText(['T'])
    await expect(unsurveyedLines).toHaveCount(1)
    await arrows.hover()
    await expect(
      page.getByText(
        'Red arrow · Shot 1.1 · Points towards Station 1.0 · Exit',
      ),
    ).toBeVisible()

    for (const [{ id }, itemCount] of [
      [first, 1],
      [second, 0],
    ] as const) {
      await openSegmentEntry(
        page,
        `/projects/${projectId}/segments/${id}`,
        'map',
      )
      await expect(labels).toHaveText(['T'])
      await expect(arrows).toHaveCount(itemCount)
      await expect(unsurveyedLines).toHaveCount(itemCount)
    }
  })

  test('asks first when the stations’ depths differ, connects them when the surveyor continues, and keeps the connection after a reload', async ({
    page,
    request,
  }) => {
    // Station 1.1 is at 6 m, and station 2.0 at 8 m.
    await postTwoSegments(request, [5, 8])

    await page.goto(`/projects/${projectId}/map`)
    const labels = page.getByTestId('project-map-spot-label')
    await expect(page.getByTestId('segment-map-station')).toHaveCount(4)

    await page.getByRole('button', { name: 'Station 1.1', exact: true }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'Connect to…' }).click()
    await page.getByRole('button', { name: 'Station 2.0', exact: true }).focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Connect these stations?' })
    await expect(dialog).toContainText("These stations' depths differ by 2 m.")
    // The dialog fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiDialog-container')).toHaveCSS('opacity', '1')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await dialog.getByRole('button', { name: 'Connect anyway' }).click()

    await expect(labels).toHaveText(['1.1 / 2.0'])
    await expect(dialog).toHaveCount(0)
    await page.reload()
    await expect(labels).toHaveText(['1.1 / 2.0'])
  })
})
