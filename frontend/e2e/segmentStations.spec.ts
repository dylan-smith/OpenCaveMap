import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Inserting and removing stations on the entry screen. The rest of the screen is in segments.spec.ts.
test.describe('Segment stations', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `Segments test project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    projectId = ((await response.json()) as { id: number }).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('says what removing a station will do, changes nothing on Cancel, and removes it once confirmed', async ({
    page,
    request,
  }) => {
    const created = await request.post(
      `${projectsApiUrl}/${projectId}/segments`,
      {
        data: {
          surveyDate: '2026-11-21',
          unitSystem: 'metric',
          stations: [{ depth: 3 }, { depth: 7 }, { depth: 9 }],
          shots: [
            { distance: 10, azimuth: 45 },
            { distance: 20, azimuth: 90 },
          ],
        },
      },
    )
    expect(created.ok()).toBe(true)
    const { id } = (await created.json()) as { id: number }

    await page.goto(`/projects/${projectId}/segments/${id}`)
    const remove = page.getByRole('button', { name: 'Remove Station 1.1' })
    const stations = page.getByLabel(/^Station \d+\.\d+ depth/)
    await remove.click()
    const dialog = page.getByRole('dialog', { name: 'Remove Station 1.1?' })
    await expect(dialog).toContainText(
      'Station 1.1 will be removed, and so will Shot 1.1, the shot from Station 1.0 to it.',
    )
    await expect(dialog).toContainText(
      'Shot 1.2, which runs from Station 1.1 to Station 1.2, will run from Station 1.0 to Station 1.2 instead.',
    )
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
    await expect(remove).toBeFocused()
    await expect(stations).toHaveCount(3)

    await remove.click()
    await dialog.getByRole('button', { name: 'Remove station' }).click()
    await expect(stations).toHaveCount(2)
    await expect(page.getByLabel('Station 1.0 depth (m)')).toBeFocused()
    // The shot that left the removed station now leaves the one before it.
    const flagged = page.getByLabel('Shot 1.1 distance (m)')
    await expect(flagged).toHaveValue('20')
    await expect(flagged).toHaveAccessibleDescription(/need checking/)
  })

  test('inserts a station and removes it again from the keyboard alone', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await expect(page.getByText(/Alt\+I inserts a station/)).toBeVisible()
    await page.getByLabel('Station 1.0 depth (m)').focus()
    for (const reading of ['3', '10', '045', '7', '20', '090']) {
      await page.keyboard.type(reading)
      await page.keyboard.press('Enter')
    }
    await page.keyboard.type('9')
    const stations = page.getByLabel(/^Station \d+\.\d+ depth/)
    await expect(stations).toHaveCount(3)

    // Tab skips the rows' buttons, so Alt+I in a station's depth asks to insert after it.
    for (let reading = 0; reading < 3; reading++) {
      await page.keyboard.press('Shift+Tab')
    }
    await expect(page.getByLabel('Station 1.1 depth (m)')).toBeFocused()
    await page.keyboard.press('Alt+i')
    const inserting = page.getByRole('dialog', {
      name: 'Insert a station after Station 1.1?',
    })
    await expect(
      inserting.getByRole('button', { name: 'Cancel' }),
    ).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(stations).toHaveCount(4)
    await expect(page.getByLabel('Shot 1.2 distance (m)')).toBeFocused()
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('7')

    // Alt+R in the new station's depth asks to remove it. Escape goes back to the depth.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    const added = page.getByLabel('Station 1.2 depth (m)')
    await expect(added).toBeFocused()
    await page.keyboard.press('Alt+r')
    const removing = page.getByRole('dialog', { name: 'Remove Station 1.2?' })
    await expect(removing.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(removing).toBeHidden()
    await expect(added).toBeFocused()
    await expect(stations).toHaveCount(4)

    await page.keyboard.press('Alt+r')
    await expect(removing.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(stations).toHaveCount(3)
    await expect(page.getByLabel('Station 1.1 depth (m)')).toBeFocused()
    await expect(page.getByLabel('Station 1.2 depth (m)')).toHaveValue('9')
  })

  test.describe('on a phone', () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })

    test('leaves out the note naming the keys, and still inserts with the button', async ({
      page,
    }) => {
      await page.goto(`/projects/${projectId}/segments/new`)
      await expect(page.getByLabel('Station 1.0 depth (m)')).toBeVisible()
      await expect(page.getByText(/Alt\+I inserts a station/)).toBeHidden()

      await page
        .getByRole('button', { name: 'Insert station after Station 1.0' })
        .tap()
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
    const created = await request.post(segmentsUrl, {
      data: {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        stations: [
          { depth: 3, note: 'Line arrow' },
          { depth: 7 },
          { depth: 9, note: 'Jump left' },
        ],
        shots: [
          { distance: 10, azimuth: 45 },
          { distance: 20, azimuth: 90, note: 'Restriction' },
        ],
      },
    })
    expect(created.ok()).toBe(true)
    const before = (await created.json()) as SavedSegment

    await page.goto(`/projects/${projectId}/segments/${before.id}`)
    await page
      .getByRole('button', { name: 'Insert station after Station 1.1' })
      .click()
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

    await page.getByRole('link', { name: /Segment 1/ }).click()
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
