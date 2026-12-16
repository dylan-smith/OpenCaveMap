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

  test('adds an arrow to a shot on the segment map, saves it, and shows it again after a reload', async ({
    page,
    request,
  }) => {
    // A straight line east of two shots.
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      name: 'Straight',
      unitSystem: 'metric',
      stations: Array.from({ length: 3 }, () => ({ depth: 5 })),
      shots: Array.from({ length: 2 }, () => ({
        distance: 10,
        azimuth: 90,
        type: 'permanent',
      })),
    })
    const entry = `/projects/${projectId}/segments/${id}`

    await openSegmentEntry(page, entry, 'map')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const arrows = map.getByTestId('segment-map-arrow')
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
    await expect(arrows).toHaveAttribute('data-colour', 'red')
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
    await expect(arrows).toHaveAttribute('data-colour', 'red')
    expect(await centre()).toBeCloseTo(box.x + box.width / 4, -1)
  })
})
