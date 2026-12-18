import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Cookies and REMs on a segment's shots, added on the segment map in map mode and saved with the segment.
test.describe('Cookies and REMs', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, { name: `Cookies test project ${Date.now()}` })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('adds a cookie and a REM to a shot on the segment map, sets the cookie’s color and note in its panel, saves them, and shows them again after a reload', async ({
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
    // While the cookie's panel is open the rest of the screen is hidden from assistive technology, so they are found by
    // test id, on the only segment map map mode shows.
    const cookies = page.getByTestId('segment-map-cookie')
    const rems = page.getByTestId('segment-map-rem')
    const box = (await map
      .getByTestId('segment-map-shot')
      .nth(1)
      .boundingBox())!
    await page.mouse.click(box.x + box.width / 4, box.y + box.height / 2)
    await page
      .getByRole('menu', { name: 'Shot 1.2' })
      .getByRole('menuitem', { name: 'Add cookie here' })
      .click()

    await expect(cookies).toHaveCount(1)
    await expect(cookies).toHaveAttribute('data-color', 'red')
    // Its panel opens at once, with no direction to choose.
    const panel = page.getByRole('dialog', { name: 'Cookie on Shot 1.2' })
    await expect(panel.getByRole('radio')).toHaveCount(0)
    await panel.getByRole('combobox', { name: 'Color' }).click()
    await page.getByRole('option', { name: 'Green' }).click()
    await panel.getByLabel('Note').fill('Team B')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    // A REM three quarters along the same shot, left red with no note.
    await page.mouse.click(box.x + (box.width * 3) / 4, box.y + box.height / 2)
    await page
      .getByRole('menu', { name: 'Shot 1.2' })
      .getByRole('menuitem', { name: 'Add REM here' })
      .click()
    const remPanel = page.getByRole('dialog', { name: 'REM on Shot 1.2' })
    await expect(remPanel).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(remPanel).toBeHidden()
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the cookie and the REM come from the API.
    await openSegmentEntry(page, entry, 'map')

    await expect(cookies).toHaveCount(1)
    await expect(cookies).toHaveAttribute('data-color', 'green')
    const placed = (await cookies.boundingBox())!
    expect(placed.x + placed.width / 2).toBeCloseTo(box.x + box.width / 4, -1)
    await cookies.hover()
    await expect(
      page.getByText('Green cookie · Shot 1.2 · Team B'),
    ).toBeVisible()
    await expect(rems).toHaveCount(1)
    await expect(rems).toHaveAttribute('data-color', 'red')
    const rem = (await rems.boundingBox())!
    expect(rem.x + rem.width / 2).toBeCloseTo(box.x + (box.width * 3) / 4, -1)
  })
})
