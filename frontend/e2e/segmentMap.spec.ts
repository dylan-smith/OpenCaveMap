import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// The segment map on the entry screen. The rest of the screen is in segments.spec.ts.
test.describe('Segment map', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Segment map test project ${Date.now()}`,
      })
    ).id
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
    await openSegmentEntry(page, row, 'edit')

    await expect(stations).toHaveCount(3)
    await expect(shots).toHaveCount(2)
  })

  test('draws a shot marked as a jump shot dashed, and still does once it is saved and reopened', async ({
    page,
    request,
  }) => {
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      unitSystem: 'metric',
      stations: [
        { depth: 3, openWater: false, stationType: 'none' },
        { depth: 7, openWater: false, stationType: 'none' },
        { depth: 9, openWater: false, stationType: 'none' },
      ],
      shots: [
        { distance: 12.5, azimuth: 45, type: 'permanent' },
        { distance: 8, azimuth: 300, type: 'permanent' },
      ],
    })
    const url = `/projects/${projectId}/segments/${id}`
    await openSegmentEntry(page, url, 'edit')
    const shots = page
      .getByRole('img', { name: 'Segment map of segment 1' })
      .getByTestId('segment-map-shot')
    await expect(shots.first()).not.toHaveAttribute('stroke-dasharray')

    await page.getByRole('button', { name: 'Shot 1.1 actions' }).click()
    await page.getByRole('menuitem', { name: 'Mark as jump shot' }).click()
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    // Opened by its address, so the page loads afresh from what was saved.
    await openSegmentEntry(page, url, 'edit')

    await expect(
      page
        .getByTestId('segment-row')
        .filter({ hasText: 'Shot 1.1' })
        .getByText('Jump', { exact: true }),
    ).toBeVisible()
    await expect(shots.first()).toHaveAttribute('stroke-dasharray')
    await expect(shots.nth(1)).not.toHaveAttribute('stroke-dasharray')
  })

  // Only a browser lays the rows out. A field's floating label sits on its top edge, above the row's fields.
  test('highlights a row the pointer is over with a band over its own labels and fields, dividing from its neighbours midway', async ({
    page,
    request,
  }) => {
    const { id } = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      unitSystem: 'imperial',
      stations: [
        { depth: 10, openWater: false, stationType: 'none' },
        { depth: 14.7, openWater: false, stationType: 'none' },
        { depth: 12, openWater: false, stationType: 'none' },
      ],
      shots: [
        { distance: 19, azimuth: 213, type: 'permanent' },
        { distance: 8, azimuth: 300, type: 'permanent' },
      ],
    })
    // The form's rows are in edit mode.
    await openSegmentEntry(
      page,
      `/projects/${projectId}/segments/${id}`,
      'edit',
    )
    const rows = page.getByTestId('segment-row')

    for (const [index, label] of [
      [1, 'Shot 1.1'],
      [2, 'Station 1.1'],
    ] as const) {
      await rows.filter({ hasText: label }).hover()
      await expect(rows.nth(index)).toHaveAttribute('data-highlighted')

      // Each row's highlight band, if it has one, and the top and bottom of its labels and fields.
      const [previous, own, next] = await rows.evaluateAll(
        (elements, at) =>
          elements.slice(at - 1, at + 2).map((row) => {
            const box = row.getBoundingClientRect()
            const band = getComputedStyle(row, '::before')
            const parts = [
              ...row.querySelectorAll('label, .MuiFormControl-root'),
            ].map((part) => part.getBoundingClientRect())
            return {
              bandTop: box.top + parseFloat(band.top),
              bandBottom: box.bottom - parseFloat(band.bottom),
              top: Math.min(...parts.map((part) => part.top)),
              bottom: Math.max(...parts.map((part) => part.bottom)),
            }
          }),
        index,
      )
      // Each edge is where two rows divide: the middle of the blank space the eye sees between the upper row's fields
      // and the letters of the lower row's floating labels, which start below the top of the label's box.
      const labelInk = 5
      const divide = (upper: { bottom: number }, lower: { top: number }) =>
        (upper.bottom + lower.top + labelInk) / 2
      expect(Math.abs(own.bandTop - divide(previous, own))).toBeLessThanOrEqual(
        1,
      )
      expect(Math.abs(own.bandBottom - divide(own, next))).toBeLessThanOrEqual(
        1,
      )
    }
  })
})
