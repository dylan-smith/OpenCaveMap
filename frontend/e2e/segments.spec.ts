import { e2eUserName, expect, test } from './fixtures'

// The backend started by playwright.config.ts.
const projectsApiUrl = 'http://localhost:5269/api/projects'

test.describe('Segments', () => {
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

  test('adds a segment and sees it listed on the project page', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    await expect(page.getByText('No segments yet.')).toBeVisible()

    await page.getByRole('link', { name: 'Add segment' }).click()
    await expect(
      page.getByRole('heading', { name: 'Segment 1', exact: true }),
    ).toBeVisible()
    await expect(page.getByLabel('Survey date')).toHaveValue('')

    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Name', { exact: true }).fill('Main line upstream')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Station 1.0 note').fill('Line arrow')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('045')
    await page.getByLabel('Station 1.1 depth (m)').fill('7.25')
    await page.getByRole('button', { name: 'Add shot and station' }).click()
    await page.getByLabel('Shot 1.2 distance (m)').fill('8')
    await page.getByLabel('Shot 1.2 azimuth (°)').fill('360')
    await page.getByLabel('Station 1.2 depth (m)').fill('9')
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    const segment = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segment).toHaveCount(1)
    await expect(segment).toContainText('Segment 1 · Main line upstream')
    await expect(segment).toContainText('2026-11-21 · 3 stations · 20.5 m')
  })

  test('keeps what was typed when the segment is rejected, and starts the next one on the same day', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(
      page.getByText("This segment couldn't be saved.", { exact: false }),
    ).toBeVisible()
    await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('3')
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    await page.getByLabel('Shot 1.1 distance (m)').fill('5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('90')
    await page.getByLabel('Station 1.1 depth (m)').fill('4')
    await page.getByRole('button', { name: 'Save segment' }).click()
    await page.getByRole('link', { name: 'Add segment' }).click()

    await expect(
      page.getByRole('heading', { name: 'Segment 2', exact: true }),
    ).toBeVisible()
    await expect(page.getByLabel('Survey date')).toHaveValue('2026-11-21')
  })

  test('shows the message beside a reading that is not a number or is left blank, and saves once each is fixed', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12,5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('045')
    await page.getByRole('button', { name: 'Save segment' }).click()

    // The screen says this itself. A reading left blank is the API's to say, once every reading typed is a number.
    const distance = page.getByLabel('Shot 1.1 distance (m)')
    await expect(distance).toHaveAttribute('aria-invalid', 'true')
    await expect(distance).toHaveAccessibleDescription(
      'Distance must be a number, such as 12.5.',
    )
    await expect(page.getByRole('alert')).toContainText('1 field needs fixing.')

    await distance.fill('12.5')
    await page.getByRole('button', { name: 'Save segment' }).click()

    const depth = page.getByLabel('Station 1.1 depth (m)')
    await expect(depth).toHaveAttribute('aria-invalid', 'true')
    await expect(depth).toHaveAccessibleDescription('Depth is required.')
    await expect(page.getByRole('alert')).toContainText('1 field needs fixing.')

    await depth.fill('7')
    await expect(depth).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('alert')).toBeHidden()
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(
      page.getByRole('list', { name: 'Segments' }).getByRole('listitem'),
    ).toContainText('Segment 1')
  })

  test('reopens a saved segment, changes a depth and adds a station, and sees the change when it is reopened', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Station 1.0 note').fill('Line arrow')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('045')
    await page.getByLabel('Station 1.1 depth (m)').fill('7.25')
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))

    await page.getByRole('link', { name: /Segment 1/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Segment 1', exact: true }),
    ).toBeVisible()
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('7.25')
    await expect(page.getByLabel('Station 1.0 note')).toHaveValue('Line arrow')
    await page.getByLabel('Station 1.1 depth (m)').fill('8.5')
    await page.getByRole('button', { name: 'Add shot and station' }).click()
    await page.getByLabel('Shot 1.2 distance (m)').fill('4')
    await page.getByLabel('Shot 1.2 azimuth (°)').fill('180')
    await page.getByLabel('Station 1.2 depth (m)').fill('10')
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    const segment = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segment).toHaveCount(1)
    await expect(segment).toContainText('2026-11-21 · 3 stations · 16.5 m')

    await segment.getByRole('link').click()
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('8.5')
    await expect(page.getByLabel('Station 1.2 depth (m)')).toHaveValue('10')
    await expect(page.getByLabel('Station 1.0 note')).toHaveValue('Line arrow')
  })

  test('asks before leaving with an unsaved reading, stays on Stay, and discards it on Leave', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    await page.getByRole('link', { name: 'Add segment' }).click()
    const depth = page.getByLabel('Station 1.0 depth (m)')
    await depth.fill('3')
    const entryUrl = page.url()
    const leaveDialog = page.getByRole('dialog', {
      name: 'Leave without saving?',
    })

    await page.getByRole('link', { name: '← Back to project' }).click()
    await expect(leaveDialog).toBeVisible()
    await leaveDialog.getByRole('button', { name: 'Stay' }).click()
    await expect(leaveDialog).toBeHidden()
    expect(page.url()).toBe(entryUrl)
    await expect(depth).toHaveValue('3')

    await page.goBack()
    await expect(leaveDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(leaveDialog).toBeHidden()
    expect(page.url()).toBe(entryUrl)
    await expect(depth).toHaveValue('3')

    await page.getByRole('link', { name: '← Back to project' }).click()
    await leaveDialog.getByRole('button', { name: 'Leave' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(page.getByText('No segments yet.')).toBeVisible()
  })

  test('has the browser ask before closing the tab with an unsaved reading', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    const prompt = page.waitForEvent('dialog')

    await page.close({ runBeforeUnload: true })
    const dialog = await prompt

    expect(dialog.type()).toBe('beforeunload')
    await dialog.dismiss()
    expect(page.isClosed()).toBe(false)
    await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('3')
  })

  test('keeps what was typed when the sign-in expires on save, and saves it after signing in again', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('45')
    await page.getByLabel('Station 1.1 depth (m)').fill('7')
    // The API refuses the first save as if the sign-in had expired.
    await page.route(
      `**/api/projects/${projectId}/segments`,
      (route) => route.fulfill({ status: 401 }),
      { times: 1 },
    )

    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(
      page.getByRole('heading', { level: 2, name: 'Sign in' }),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Name' }).fill(e2eUserName)
    await page.getByRole('button', { name: 'Sign in as test user' }).click()

    await expect(
      page.getByText(
        'You were signed out before the segment could be saved. Save it again.',
      ),
    ).toBeVisible()
    await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('3')
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(
      page.getByRole('list', { name: 'Segments' }).getByRole('listitem'),
    ).toContainText('2026-11-21 · 2 stations · 12.5 m')
  })

  test('adds a segment, deletes it and sees it gone, and the next segment gets a new number', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('045')
    await page.getByLabel('Station 1.1 depth (m)').fill('7')
    await page.getByRole('button', { name: 'Save segment' }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))

    await page.getByRole('link', { name: /Segment 1/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Segment 1', exact: true }),
    ).toBeVisible()
    const segmentUrl = page.url()
    await page.getByRole('button', { name: 'Delete segment' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(page.getByText('No segments yet.')).toBeVisible()

    await page.goto(segmentUrl)
    await expect(
      page.getByText("That segment doesn't exist. It may have been deleted."),
    ).toBeVisible()

    await page.goto(`/projects/${projectId}`)
    await page.getByRole('link', { name: 'Add segment' }).click()
    await expect(
      page.getByRole('heading', { name: 'Segment 2', exact: true }),
    ).toBeVisible()
  })

  test('types a whole slate from the keyboard and saves it', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Survey date').fill('2026-11-21')

    await page.getByLabel('Station 1.0 depth (m)').focus()
    for (const reading of ['3', '10', '045', '5']) {
      await page.keyboard.type(reading)
      await page.keyboard.press('Enter')
    }
    await expect(page.getByLabel('Shot 1.2 distance (m)')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Alt+n')
    await page.keyboard.type('Jump left')
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Shot 1.2 distance (m)')).toBeFocused()
    await page.keyboard.type('12.5')
    await page.keyboard.press('Tab')
    await page.keyboard.type('90')
    await page.keyboard.press('Tab')
    await page.keyboard.type('6')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(
      page.getByRole('button', { name: 'Save segment' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    const segment = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segment).toHaveCount(1)
    await expect(segment).toContainText('2026-11-21 · 3 stations · 22.5 m')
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

  test('switches the project to imperial, adds a segment in feet, and sees it converted to metric and back', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    const unitSystem = page.getByRole('group', { name: 'Unit system' })
    await expect(
      unitSystem.getByRole('button', { name: 'Metric' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await unitSystem.getByRole('button', { name: 'Imperial' }).click()
    await expect(
      unitSystem.getByRole('button', { name: 'Imperial' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('link', { name: 'Add segment' }).click()
    await page.getByLabel('Survey date').fill('2026-11-21')
    await page.getByLabel('Station 1.0 depth (ft)').fill('10')
    await page.getByLabel('Shot 1.1 distance (ft)').fill('30')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('090')
    await page.getByLabel('Station 1.1 depth (ft)').fill('20')
    await page.getByRole('button', { name: 'Save segment' }).click()

    const segment = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segment).toContainText('2026-11-21 · 2 stations · 30 ft')
    await segment.getByRole('link').click()
    await expect(page.getByLabel('Shot 1.1 distance (ft)')).toHaveValue('30')
    await page.getByRole('link', { name: '← Back to project' }).click()

    // 30 feet is 9.144 metres, and depths of 10 and 20 feet are 3.048 and 6.096.
    await unitSystem.getByRole('button', { name: 'Metric' }).click()
    await expect(segment).toContainText('2026-11-21 · 2 stations · 9.14 m')
    await segment.getByRole('link').click()
    await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('3.05')
    await expect(page.getByLabel('Shot 1.1 distance (m)')).toHaveValue('9.14')
    await expect(page.getByLabel('Shot 1.1 azimuth (°)')).toHaveValue('90')
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('6.1')
    // Saved untouched in metres, the readings are kept as they were stored.
    await page.getByRole('button', { name: 'Save segment' }).click()

    await unitSystem.getByRole('button', { name: 'Imperial' }).click()
    await expect(segment).toContainText('2026-11-21 · 2 stations · 30 ft')
    await segment.getByRole('link').click()
    await expect(page.getByLabel('Station 1.0 depth (ft)')).toHaveValue('10')
    await expect(page.getByLabel('Shot 1.1 distance (ft)')).toHaveValue('30')
    await expect(page.getByLabel('Station 1.1 depth (ft)')).toHaveValue('20')
  })
})
