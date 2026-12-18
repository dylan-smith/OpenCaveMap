import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Arrows on a segment's shots, added on the segment map in map mode and saved with the segment.
test.describe('Arrows', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, { name: `Arrows test project ${Date.now()}` })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('adds an arrow to a shot on the segment map, sets its color and note in its panel, saves it, and shows it again after a reload', async ({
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
    // While the arrow's panel is open the rest of the screen is hidden from assistive technology, so they are found by
    // test id, on the only segment map map mode shows.
    const arrows = page.getByTestId('segment-map-arrow')
    await expect(arrows).toHaveCount(0)
    const box = (await map
      .getByTestId('segment-map-shot')
      .nth(1)
      .boundingBox())!
    await page.mouse.click(box.x + box.width / 4, box.y + box.height / 2)
    await page
      .getByRole('menu', { name: 'Shot 1.2' })
      .getByRole('menuitem', { name: 'Add arrow here' })
      .click()

    await expect(arrows).toHaveCount(1)
    await expect(arrows).toHaveAttribute('data-color', 'red')
    // Its panel opens at once.
    const panel = page.getByRole('dialog', { name: 'Arrow on Shot 1.2' })
    await panel.getByRole('combobox', { name: 'Color' }).click()
    await page.getByRole('option', { name: 'Blue' }).click()
    await panel.getByLabel('Note').fill('Exit 200m')
    await expect(arrows).toHaveAttribute('data-color', 'blue')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    // Drawn a quarter along shot 1.2, where it was clicked.
    const centre = async () => {
      const placed = (await arrows.boundingBox())!
      return placed.x + placed.width / 2
    }
    expect(await centre()).toBeCloseTo(box.x + box.width / 4, -1)

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the arrow comes from the API.
    await openSegmentEntry(page, entry, 'map')

    await expect(arrows).toHaveCount(1)
    await expect(arrows).toHaveAttribute('data-color', 'blue')
    expect(await centre()).toBeCloseTo(box.x + box.width / 4, -1)
    await arrows.hover()
    await expect(
      page.getByText(
        'Blue arrow · Shot 1.2 · Points towards Station 1.1 · Exit 200m',
      ),
    ).toBeVisible()
  })
})
