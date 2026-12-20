import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// The project map: every segment of a project drawn on one page.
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
})
