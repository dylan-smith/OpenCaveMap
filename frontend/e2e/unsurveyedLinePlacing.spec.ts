import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Unsurveyed lines placed on the segment map in map mode, by eye, and saved with the segment.
test.describe('Placing an unsurveyed line', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Unsurveyed lines test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('places one beside a shot with the button and two clicks, saves it, and shows it again after a reload', async ({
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
    const lines = map.getByTestId('segment-map-unsurveyed-line')
    const guideText = map.getByTestId('segment-map-placing-text')
    await expect(lines).toHaveCount(0)
    const shot = (await map
      .getByTestId('segment-map-shot')
      .nth(1)
      .boundingBox())!
    // 40 pixels north of the middle of shot 1.2, then aimed north-east from there.
    const start = {
      x: shot.x + shot.width / 2,
      y: shot.y + shot.height / 2 - 40,
    }
    const aim = { x: start.x + 50, y: start.y - 50 }

    // A click on the segment map's empty space, at its corner, offers the same placing in a menu.
    const corner = (await map.boundingBox())!
    await page.mouse.click(corner.x + 5, corner.y + 5)
    const menu = page.getByRole('menu', { name: 'Segment map' })
    await expect(menu.getByRole('menuitem')).toHaveText(['Add unsurveyed line'])
    // The menu fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiPopover-paper')).toHaveCSS('opacity', '1')
    const menuResults = await new AxeBuilder({ page }).analyze()
    expect(menuResults.violations).toEqual([])
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()

    await page.getByRole('button', { name: 'Add unsurveyed line' }).click()
    await page.mouse.move(start.x, start.y)
    await expect(guideText).toHaveText(/^\d+(\.\d+)? m$/)
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
    await page.mouse.click(start.x, start.y)
    await page.mouse.move(aim.x, aim.y)
    await expect(guideText).toHaveText('45°')
    await page.mouse.click(aim.x, aim.y)

    await expect(guideText).toBeHidden()
    await expect(lines).toHaveCount(1)
    // The segment map opens fitted to its unsurveyed lines, so it is fitted to the new one before it is measured.
    await page.getByRole('button', { name: 'Fit to view' }).click()
    const drawn = async () => {
      const line = lines.first()
      const [x1, y1] = await Promise.all([
        line.getAttribute('x1'),
        line.getAttribute('y1'),
      ])
      return { x1: Number(x1), y1: Number(y1) }
    }
    const placed = await drawn()

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the unsurveyed line comes from the API.
    await openSegmentEntry(page, entry, 'map')

    await expect(lines).toHaveCount(1)
    const reloaded = await drawn()
    expect(reloaded.x1).toBeCloseTo(placed.x1, 0)
    expect(reloaded.y1).toBeCloseTo(placed.y1, 0)

    // Its panel opens on a click at the middle of its stub, which the drawing takes, as it takes every click on it.
    const stub = (await lines.first().boundingBox())!
    await page.mouse.click(stub.x + stub.width / 2, stub.y + stub.height / 2)
    await expect(
      page.getByRole('dialog', { name: 'Unsurveyed line off Shot 1.2' }),
    ).toBeVisible()
    // The panel fades in, and colors measured part-way through fail the contrast check.
    await expect(page.locator('.MuiPopover-paper')).toHaveCSS('opacity', '1')
    const panelResults = await new AxeBuilder({ page }).analyze()
    expect(panelResults.violations).toEqual([])
  })
})
