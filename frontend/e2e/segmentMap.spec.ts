import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// The segment map on the entry screen. The rest of the screen is in segments.spec.ts.
test.describe('Segment map', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `Segment map test project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    projectId = ((await response.json()) as { id: number }).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('draws a segment as it is typed, as a thumbnail in the list once saved, and again when it is reopened', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const stations = map.getByTestId('segment-map-station')
    const shots = map.getByTestId('segment-map-shot')
    await expect(map).toBeVisible()
    await expect(stations).toHaveCount(1)

    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('45')
    await page.getByLabel('Station 1.1 depth (m)').fill('7')
    await page.getByRole('button', { name: 'Add shot and station' }).click()
    await page.getByLabel('Shot 1.2 distance (m)').fill('8')
    await page.getByLabel('Shot 1.2 azimuth (°)').fill('300')
    await expect(stations).toHaveCount(2)
    await expect(shots).toHaveCount(1)

    await page.getByLabel('Station 1.2 depth (m)').fill('9')
    await expect(stations).toHaveCount(3)
    await expect(shots).toHaveCount(2)

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    const row = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('link')
      .first()
    await expect(row.getByTestId('segment-map-station')).toHaveCount(3)
    await expect(row.getByTestId('segment-map-shot')).toHaveCount(2)
    await row.click()

    await expect(stations).toHaveCount(3)
    await expect(shots).toHaveCount(2)
  })
})
