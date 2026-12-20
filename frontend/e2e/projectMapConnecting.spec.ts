import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Connecting two segments on the project map, through the real API.
test.describe('Connecting segments on the project map', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Project map connecting test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('connects a station of one segment to one of another, by pointer and by keyboard, and keeps the connection after a reload', async ({
    page,
    request,
  }) => {
    // Segment 1 heads east, and segment 2 north.
    for (const azimuth of [90, 0]) {
      await postSegment(request, projectId, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        stations: [
          { depth: 5, openWater: false, stationType: 'none' },
          { depth: 6, openWater: false, stationType: 'none' },
        ],
        shots: [{ distance: 12, azimuth, type: 'permanent' }],
      })
    }

    await page.goto(`/projects/${projectId}/map`)
    const map = page.getByRole('img', { name: 'Project map' })
    const labels = map.getByTestId('project-map-point-label')
    await expect(map.getByTestId('segment-map-station')).toHaveCount(4)
    await expect(labels).toHaveCount(0)

    // Station 1.1 is pressed with the pointer.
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

    // Station 2.0 is pressed from the keyboard.
    await page.getByRole('button', { name: 'Station 2.0' }).focus()
    await page.keyboard.press('Enter')

    await expect(labels).toHaveText(['1.1 / 2.0'])
    await expect(page.getByRole('status')).toHaveCount(0)
    await page.reload()
    await expect(labels).toHaveText(['1.1 / 2.0'])

    // Zoomed in until the connected point is past the drawing's right edge, its button, given the keyboard's focus,
    // leaves the drawing where it is.
    const drawn = (await map.boundingBox())!
    for (let press = 0; press < 3; press++) {
      await page.getByRole('button', { name: 'Zoom in' }).click()
    }
    const point = page.getByRole('button', { name: 'Station 1.1 / 2.0' })
    await expect
      .poll(async () => (await point.boundingBox())!.x)
      .toBeGreaterThan(drawn.x + drawn.width + 50)
    await point.focus()
    expect(await map.boundingBox()).toEqual(drawn)
  })
})
