import { expect, openSegmentEntry, test } from './fixtures'
import { projectsApiUrl } from './urls'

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

  // A date field has no value while it's partly typed, as when it's blank, so only the browser's field can tell them
  // apart, which jsdom's can't.
  test('refuses a partly typed survey date, and saves the segment with no date once the field is blank', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}/segments/new`)
    await page.getByLabel('Station 1.0 depth (m)').fill('3')
    await page.getByLabel('Shot 1.1 distance (m)').fill('5')
    await page.getByLabel('Shot 1.1 azimuth (°)').fill('90')
    await page.getByLabel('Station 1.1 depth (m)').fill('4')
    await page.getByLabel('Survey date').fill('')
    await page.getByLabel('Survey date').click()
    await page.keyboard.type('11')
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(page.getByLabel('Survey date')).toHaveAccessibleDescription(
      'Survey date must have a day, month and year, or be left blank.',
    )
    await expect(page).toHaveURL(/\/segments\/new$/)

    await page.getByLabel('Survey date').fill('')
    await page.getByRole('button', { name: 'Save segment' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(
      page.getByRole('list', { name: 'Segments' }).getByRole('listitem'),
    ).toContainText('No survey date · 2 stations · 5 m')
  })

  test('keeps what was typed when the segment is rejected, and saves it once corrected', async ({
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

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await expect(
      page.getByRole('list', { name: 'Segments' }).getByRole('listitem'),
    ).toHaveCount(1)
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

    await openSegmentEntry(
      page,
      page.getByRole('link', { name: /Segment 1/ }),
      'edit',
    )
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

    await openSegmentEntry(page, segment.getByRole('link'), 'edit')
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

    await openSegmentEntry(
      page,
      page.getByRole('link', { name: /Segment 1/ }),
      'edit',
    )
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
    await openSegmentEntry(page, segment.getByRole('link'), 'edit')
    await expect(page.getByLabel('Shot 1.1 distance (ft)')).toHaveValue('30')
    await page.getByRole('link', { name: '← Back to project' }).click()

    // 30 feet is 9.144 metres, and depths of 10 and 20 feet are 3.048 and 6.096.
    await unitSystem.getByRole('button', { name: 'Metric' }).click()
    await expect(segment).toContainText('2026-11-21 · 2 stations · 9.14 m')
    await openSegmentEntry(page, segment.getByRole('link'), 'edit')
    await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('3.05')
    await expect(page.getByLabel('Shot 1.1 distance (m)')).toHaveValue('9.14')
    await expect(page.getByLabel('Shot 1.1 azimuth (°)')).toHaveValue('90')
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('6.1')
    // Saved untouched in metres, the readings are kept as they were stored.
    await page.getByRole('button', { name: 'Save segment' }).click()

    await unitSystem.getByRole('button', { name: 'Imperial' }).click()
    await expect(segment).toContainText('2026-11-21 · 2 stations · 30 ft')
    await openSegmentEntry(page, segment.getByRole('link'), 'edit')
    await expect(page.getByLabel('Station 1.0 depth (ft)')).toHaveValue('10')
    await expect(page.getByLabel('Shot 1.1 distance (ft)')).toHaveValue('30')
    await expect(page.getByLabel('Station 1.1 depth (ft)')).toHaveValue('20')
  })
})
