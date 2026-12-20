import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Removing a connection from the project map, through the real API.
test.describe('Removing a connection on the project map', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Project map removing test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('removes a connection from its point’s menu, and keeps it removed after a reload', async ({
    page,
    request,
  }) => {
    // Segment 1 heads east, and segment 2 north from its last station.
    const segments = []
    for (const azimuth of [90, 0]) {
      segments.push(
        await postSegment(request, projectId, {
          surveyDate: '2026-11-21',
          unitSystem: 'metric',
          stations: [
            { depth: 5, openWater: false, stationType: 'none' },
            { depth: 6, openWater: false, stationType: 'none' },
          ],
          shots: [{ distance: 12, azimuth, type: 'permanent' }],
        }),
      )
    }
    const connected = await request.post(
      `${projectsApiUrl}/${projectId}/connections`,
      {
        data: {
          stationId: segments[0].stations[1].id,
          otherStationId: segments[1].stations[0].id,
        },
      },
    )
    expect(connected.ok()).toBe(true)

    await page.goto(`/projects/${projectId}/map`)
    const map = page.getByRole('img', { name: 'Project map' })
    const labels = map.getByTestId('project-map-point-label')
    await expect(labels).toHaveText(['1.1 / 2.0'])

    await page.getByRole('button', { name: 'Station 1.1 / 2.0' }).focus()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu', { name: 'Station 1.1 / 2.0' })
    await expect(menu).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await menu
      .getByRole('menuitem', { name: 'Remove connection to 2.0' })
      .click()

    await expect(labels).toHaveCount(0)
    await page.reload()
    await expect(map.getByTestId('segment-map-station')).toHaveCount(4)
    await expect(labels).toHaveCount(0)
  })
})
