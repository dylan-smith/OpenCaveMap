import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Stations at a T, marked from their row's menu in edit mode, saved with the segment and drawn with a "T" beside them.
test.describe('T', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `T test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('marks a station as a T from its row, sees its "T" drawn, saves it, and sees the "T" beside it again after a reload', async ({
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

    await openSegmentEntry(page, entry, 'edit')
    const map = page.getByRole('img', { name: 'Segment map of segment 1' })
    const labels = map.getByTestId('segment-map-t')
    await expect(labels).toHaveCount(0)
    await page.getByRole('button', { name: 'Station 1.1 actions' }).click()
    await page.getByRole('menuitem', { name: 'Mark as T' }).click()

    await expect(labels).toHaveCount(1)
    // The station keeps its dot.
    await expect(map.getByTestId('segment-map-station')).toHaveCount(3)

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(`/projects/${projectId}`)
    // Loads the page afresh, so the mark comes from the API.
    await openSegmentEntry(page, entry, 'map')

    // Still there, north of the middle station, on the left of the shot east that arrives at it.
    await expect(labels).toHaveCount(1)
    const label = (await labels.boundingBox())!
    const station = (await map
      .getByTestId('segment-map-station')
      .nth(1)
      .boundingBox())!
    expect(label.y + label.height / 2).toBeLessThan(station.y)
    expect(label.x).toBeLessThan(station.x + station.width)
    expect(label.x + label.width).toBeGreaterThan(station.x)
  })
})
