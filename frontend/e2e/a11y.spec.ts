import AxeBuilder from '@axe-core/playwright'
import { postProject, postSegment } from './api'
import { test, expect, openSegmentEntry } from './fixtures'
import { importFromMnemo } from './mnemoExcerpt'
import { projectsApiUrl } from './urls'

test.describe('Accessibility', () => {
  test('main page has no detectable accessibility violations', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'OpenCaveMap' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Create project' }),
    ).toBeVisible()

    const results = await new AxeBuilder({ page }).analyze()

    expect(results.violations).toEqual([])
  })

  test('project page has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id, name } = await postProject(request, {
      name: `A11y test project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('project page with a segment has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id, name } = await postProject(request, {
      name: `A11y segments project ${Date.now()}`,
    })

    try {
      await postSegment(request, id, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        name: 'Main line',
        stations: [
          { depth: 3, openWater: false, stationType: 'none' },
          { depth: 7, openWater: false, stationType: 'none' },
        ],
        shots: [{ distance: 12.5, azimuth: 45, type: 'permanent' }],
      })

      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await expect(page.getByText('Segment 1 · Main line')).toBeVisible()
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('segment entry screen with a segment map, a jump shot, a station in open water and an end of line has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y entry project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page.getByLabel('Station 1.0 depth (m)').fill('3')
      await page.getByLabel('Shot 1.1 distance (m)').fill('12.5')
      await page.getByLabel('Shot 1.1 azimuth (°)').fill('45')
      await page.getByRole('button', { name: 'Shot 1.1 actions' }).click()
      await page.getByRole('menuitem', { name: 'Mark as jump shot' }).click()
      // The menu fades out, and is still measured until it has gone.
      await expect(page.locator('.MuiMenu-paper')).toHaveCount(0)
      await page.getByRole('button', { name: 'Station 1.0 actions' }).click()
      await page.getByRole('menuitem', { name: 'Mark as open water' }).click()
      await expect(page.locator('.MuiMenu-paper')).toHaveCount(0)
      await page.getByRole('button', { name: 'Station 1.1 actions' }).click()
      await page.getByRole('menuitem', { name: 'Mark as end of line' }).click()
      await expect(page.locator('.MuiMenu-paper')).toHaveCount(0)
      await expect(page.getByText('End of line')).toBeVisible()
      await page.getByLabel('Station 1.1 depth (m)').fill('7')
      const segmentMap = page.getByRole('img', {
        name: 'Segment map of segment 1',
      })
      await expect(segmentMap.getByTestId('segment-map-shot')).toHaveCount(1)
      await expect(
        segmentMap.getByTestId('segment-map-open-water'),
      ).toHaveCount(1)
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('segment entry screen in map mode with a T, one in open water, has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y T project ${Date.now()}`,
    })

    try {
      const segment = await postSegment(request, id, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        name: 'Main line',
        stations: [
          { depth: 3, openWater: true, stationType: 't' },
          { depth: 7, openWater: false, stationType: 'none' },
          { depth: 9, openWater: false, stationType: 't' },
        ],
        shots: [
          { distance: 12.5, azimuth: 45, type: 'permanent' },
          { distance: 8, azimuth: 120, type: 'permanent' },
        ],
      })

      await openSegmentEntry(
        page,
        `/projects/${id}/segments/${segment.id}`,
        'map',
      )
      await expect(
        page
          .getByRole('img', { name: 'Segment map of segment 1' })
          .getByTestId('segment-map-station-label'),
      ).toHaveCount(2)
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('segment entry screen showing validation messages has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y messages project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await expect(
        page.getByRole('heading', { name: 'Segment 1', exact: true }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Save segment' }).click()
      await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveAttribute(
        'aria-invalid',
        'true',
      )
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('leave without saving dialog has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y leave project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page.getByLabel('Station 1.0 depth (m)').fill('3')
      await page.getByRole('link', { name: '← Back to project' }).click()
      await expect(
        page.getByRole('dialog', { name: 'Leave without saving?' }),
      ).toBeVisible()
      // The dialog fades in, and colors measured part-way through fail the contrast check.
      await expect(page.locator('.MuiDialog-container')).toHaveCSS(
        'opacity',
        '1',
      )
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('segment entry screen with a flagged shot has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y flagged project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await expect(
        page.getByRole('heading', { name: 'Segment 1', exact: true }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Station 1.0 actions' }).click()
      await page.getByRole('menuitem', { name: 'Insert station' }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Insert station' })
        .click()
      await page.getByRole('button', { name: 'Save segment' }).click()
      await expect(page.getByRole('alert')).toContainText(
        '1 shot needs checking.',
      )
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test("a station row's open menu has no detectable accessibility violations", async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y row menu project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page.getByRole('button', { name: 'Station 1.0 actions' }).click()
      await expect(
        page.getByRole('menu', { name: 'Station 1.0 actions' }),
      ).toBeVisible()
      // The menu fades in, and colors measured part-way through fail the contrast check.
      await expect(page.locator('.MuiMenu-paper')).toHaveCSS('opacity', '1')
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('dialog asking before a station is inserted has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y station change project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page.getByRole('button', { name: 'Station 1.0 actions' }).click()
      await page.getByRole('menuitem', { name: 'Insert station' }).click()
      await expect(
        page.getByRole('dialog', {
          name: 'Insert a station after Station 1.0?',
        }),
      ).toBeVisible()
      // The dialog fades in, and colors measured part-way through fail the contrast check.
      await expect(page.locator('.MuiDialog-container')).toHaveCSS(
        'opacity',
        '1',
      )
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  // A yellow line marker of each type, which the segment map draws with the test id segment-map-<type>, and whose panel
  // is headed with its type.
  for (const marker of [
    { type: 'arrow', direction: 'towardsFrom' },
    { type: 'cookie', direction: null },
    { type: 'rem', direction: null },
  ] as const) {
    test(`map mode with a line marker's panel open, for a ${marker.type}, has no detectable accessibility violations`, async ({
      page,
      request,
    }) => {
      const { id: projectId } = await postProject(request, {
        name: `A11y ${marker.type} panel project ${Date.now()}`,
      })

      try {
        const { id } = await postSegment(request, projectId, {
          surveyDate: '2026-11-21',
          unitSystem: 'metric',
          name: 'Main line',
          stations: [
            { depth: 3, openWater: false, stationType: 'none' },
            { depth: 7, openWater: false, stationType: 'none' },
          ],
          shots: [
            {
              distance: 12.5,
              azimuth: 90,
              type: 'permanent',
              lineMarkers: [
                {
                  id: null,
                  position: 0.5,
                  type: marker.type,
                  direction: marker.direction,
                  color: 'yellow',
                  note: 'Exit',
                },
              ],
            },
          ],
        })
        await openSegmentEntry(
          page,
          `/projects/${projectId}/segments/${id}`,
          'map',
        )
        await page
          .getByRole('img', { name: 'Segment map of segment 1' })
          .getByTestId(`segment-map-${marker.type}`)
          .click()
        await expect(
          page.getByRole('dialog', {
            name: new RegExp(`^${marker.type} on Shot 1.1$`, 'i'),
          }),
        ).toBeVisible()
        // The panel fades in, and colors measured part-way through fail the contrast check.
        await expect(page.locator('.MuiPopover-paper')).toHaveCSS(
          'opacity',
          '1',
        )
        const results = await new AxeBuilder({ page }).analyze()

        expect(results.violations).toEqual([])
      } finally {
        await request.delete(`${projectsApiUrl}/${projectId}`)
      }
    })
  }

  test("project map with placing's guide shown has no detectable accessibility violations", async ({
    page,
    request,
  }) => {
    const { id } = await postProject(request, {
      name: `A11y placing project ${Date.now()}`,
    })

    try {
      await postSegment(request, id, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        name: 'Main line',
        stations: [
          { depth: 5, openWater: false, stationType: 'none' },
          { depth: 5, openWater: false, stationType: 'none' },
        ],
        shots: [{ distance: 12.5, azimuth: 90, type: 'permanent' }],
      })

      await page.goto(`/projects/${id}/map`)
      const shot = (await page.getByTestId('segment-map-shot').boundingBox())!
      await page.getByRole('button', { name: 'Add unsurveyed line' }).click()
      await page.mouse.move(shot.x + shot.width / 2, shot.y - 40)
      await expect(page.getByTestId('segment-map-placing-text')).toHaveText(
        / m$/,
      )
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('import screen showing why a file was refused has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id, name } = await postProject(request, {
      name: `A11y import refused project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await importFromMnemo(page, {
        name: 'NOT-MNEMO.DMP',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from('not a Mnemo file'),
      })
      await expect(
        page.getByRole('button', { name: 'Choose another file' }),
      ).toBeVisible()
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('not found page has no detectable accessibility violations', async ({
    page,
  }) => {
    await page.goto('/no/such/page')
    await expect(
      page.getByRole('heading', { name: 'Page not found' }),
    ).toBeVisible()

    const results = await new AxeBuilder({ page }).analyze()

    expect(results.violations).toEqual([])
  })
})
