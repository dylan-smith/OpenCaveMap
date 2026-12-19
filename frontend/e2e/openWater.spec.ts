import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Stations in open water, marked on the segment map in map mode and saved with the segment.
test.describe('Open water', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Open water test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('marks a station as in open water from its menu on the segment map, which has no detectable accessibility violations, saves it, and draws it again after a reload', async ({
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
    // While the station's menu is open the rest of the screen is hidden from assistive technology, so the discs are
    // found by test id, on the only segment map map mode shows.
    const discs = page.getByTestId('segment-map-open-water')
    await expect(discs).toHaveCount(0)
    const station = (await map
      .getByTestId('segment-map-station')
      .first()
      .boundingBox())!
    const centre = {
      x: station.x + station.width / 2,
      y: station.y + station.height / 2,
    }
    await page.mouse.click(centre.x, centre.y)
    const menu = page.getByRole('menu', { name: 'Station 1.0' })
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Mark as open water',
      'Mark as end of line',
      'Mark as T',
    ])
    // The menu fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiPopover-paper')).toHaveCSS('opacity', '1')
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
    await menu.getByRole('menuitem', { name: 'Mark as open water' }).click()

    await expect(discs).toHaveCount(1)
    // Drawn behind the station clicked.
    const drawnAt = async () => {
      const disc = (await discs.boundingBox())!
      return { x: disc.x + disc.width / 2, y: disc.y + disc.height / 2 }
    }
    expect((await drawnAt()).x).toBeCloseTo(centre.x, 0)

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the mark comes from the API.
    await openSegmentEntry(page, entry, 'map')

    await expect(discs).toHaveCount(1)
    expect((await drawnAt()).x).toBeCloseTo(centre.x, 0)
  })
})
