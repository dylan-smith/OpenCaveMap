import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Stations at an end of line, marked from their row's menu in edit mode, saved with the segment and drawn as a bar.
test.describe('End of line', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `End of line test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('marks a station as an end of line from its row, which has no detectable accessibility violations, saves it, and draws it as a bar again after a reload', async ({
    page,
    request,
  }) => {
    // A straight line east of two shots.
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Straight',
      unitSystem: 'metric',
      stations: Array.from({ length: 3 }, () => ({
        depth: 5,
        openWater: false,
        endOfLine: false,
      })),
      shots: Array.from({ length: 2 }, () => ({
        distance: 10,
        azimuth: 90,
        type: 'permanent',
      })),
    })
    const entry = `/projects/${projectId}/segments/${id}`

    await openSegmentEntry(page, entry, 'edit')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const bars = map.locator('[data-end-of-line]')
    await expect(map.getByTestId('segment-map-station')).toHaveCount(3)
    await expect(bars).toHaveCount(0)
    await page.getByRole('button', { name: 'Station 1.2 actions' }).click()
    await page.getByRole('menuitem', { name: 'Mark as end of line' }).click()

    await expect(page.getByText('End of line', { exact: true })).toBeVisible()
    // The last station is a bar in place of its dot, upright across the shot east that arrives at it.
    await expect(bars).toHaveCount(1)
    await expect(map.getByTestId('segment-map-station')).toHaveCount(3)
    const upright = async () => {
      const bar = (await bars.boundingBox())!
      return bar.height > bar.width
    }
    expect(await upright()).toBe(true)
    // The menu fades out, and is still measured until it has gone.
    await expect(page.locator('.MuiMenu-paper')).toHaveCount(0)
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the mark comes from the API.
    await openSegmentEntry(page, entry, 'map')

    await expect(bars).toHaveCount(1)
    expect(await upright()).toBe(true)
  })
})
