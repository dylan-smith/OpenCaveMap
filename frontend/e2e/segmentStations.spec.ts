import { postProject, postSegment } from './api'
import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Inserting and removing stations on the entry screen. The rest of the screen is in segments.spec.ts.
test.describe('Segment stations', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Segments test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test.describe('on a phone', () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })

    test('leaves out the note naming the keys, and still inserts from the row’s menu', async ({
      page,
    }) => {
      await page.goto(`/projects/${projectId}/segments/new`)
      await expect(page.getByLabel('Station 1.0 depth (m)')).toBeVisible()
      await expect(page.getByText(/Alt\+M opens its menu/)).toBeHidden()

      await page.getByRole('button', { name: 'Station 1.0 actions' }).tap()
      await page.getByRole('menuitem', { name: 'Insert station' }).tap()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Insert station' })
        .tap()
      await expect(page.getByLabel(/^Station \d+\.\d+ depth/)).toHaveCount(3)
    })
  })

  test('reopens a saved segment, inserts a station in the middle, checks the flagged shot, and sees the result when it is reopened', async ({
    page,
    request,
  }) => {
    const segmentsUrl = `${projectsApiUrl}/${projectId}/segments`
    type SavedSegment = {
      id: number
      stations: { id: number }[]
      shots: { id: number }[]
    }
    const before = await postSegment(request, projectId, {
      surveyDate: '2026-11-21',
      unitSystem: 'metric',
      stations: [
        { depth: 3, note: 'Line arrow', openWater: false, stationType: 'none' },
        { depth: 7, openWater: false, stationType: 'none' },
        { depth: 9, note: 'Jump left', openWater: false, stationType: 'none' },
      ],
      shots: [
        { distance: 10, azimuth: 45, type: 'permanent' },
        { distance: 20, azimuth: 90, type: 'permanent', note: 'Restriction' },
      ],
    })

    await openSegmentEntry(
      page,
      `/projects/${projectId}/segments/${before.id}`,
      'edit',
    )
    await page.getByRole('button', { name: 'Station 1.1 actions' }).click()
    await page.getByRole('menuitem', { name: 'Insert station' }).click()
    // The screen says what will happen, and waits to be told to go ahead.
    const dialog = page.getByRole('dialog', {
      name: 'Insert a station after Station 1.1?',
    })
    await expect(dialog).toContainText(
      'Shot 1.2, which runs from Station 1.1 to Station 1.2, will run from the new station to Station 1.2 instead.',
    )
    await expect(page.getByLabel(/^Station \d+\.\d+ depth/)).toHaveCount(3)
    await dialog.getByRole('button', { name: 'Insert station' }).click()
    await expect(page.getByLabel('Shot 1.2 distance (m)')).toBeFocused()
    await page.keyboard.type('5')
    await page.keyboard.press('Tab')
    await page.keyboard.type('180')
    await page.keyboard.press('Tab')
    await page.keyboard.type('8')

    // The shot that used to leave Station 1.1 now leaves the new station.
    const flagged = page.getByLabel('Shot 1.3 distance (m)')
    await expect(flagged).toHaveValue('20')
    await expect(flagged).toHaveAccessibleDescription(/need checking/)
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page.getByRole('alert')).toContainText(
      '1 shot needs checking.',
    )
    await expect(page).toHaveURL(/\/segments\/\d+$/)

    await flagged.fill('15')
    await expect(page.getByRole('alert')).toBeHidden()
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(
      page.getByRole('list', { name: 'Segments' }).getByRole('listitem'),
    ).toContainText('2026-11-21 · 4 stations · 30 m')

    await openSegmentEntry(
      page,
      page.getByRole('link', { name: /Segment 1/ }),
      'edit',
    )
    const values = [
      ['Station 1.0 depth (m)', '3'],
      ['Station 1.0 note', 'Line arrow'],
      ['Shot 1.1 distance (m)', '10'],
      ['Station 1.1 depth (m)', '7'],
      ['Shot 1.2 distance (m)', '5'],
      ['Shot 1.2 azimuth (°)', '180'],
      ['Station 1.2 depth (m)', '8'],
      ['Shot 1.3 distance (m)', '15'],
      ['Shot 1.3 note', 'Restriction'],
      ['Station 1.3 depth (m)', '9'],
      ['Station 1.3 note', 'Jump left'],
    ]
    for (const [name, value] of values) {
      await expect(page.getByLabel(name, { exact: true })).toHaveValue(value)
    }
    await expect(
      page.getByRole('button', { name: /distance and azimuth are right/ }),
    ).toHaveCount(0)

    // The stations and shots that were there before keep their identity in their new places.
    const after = (await (
      await request.get(`${segmentsUrl}/${before.id}`)
    ).json()) as SavedSegment
    expect(after.stations.map((station) => station.id)).toEqual([
      before.stations[0].id,
      before.stations[1].id,
      expect.any(Number),
      before.stations[2].id,
    ])
    expect(after.shots.map((shot) => shot.id)).toEqual([
      before.shots[0].id,
      expect.any(Number),
      before.shots[1].id,
    ])
  })
})
