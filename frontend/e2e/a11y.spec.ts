import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './fixtures'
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
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y test project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id, name } = (await response.json()) as { id: number; name: string }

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
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y segments project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id, name } = (await response.json()) as { id: number; name: string }

    try {
      const segment = await request.post(`${projectsApiUrl}/${id}/segments`, {
        data: {
          surveyDate: '2026-11-21',
          unitSystem: 'metric',
          name: 'Main line',
          stations: [{ depth: 3 }, { depth: 7 }],
          shots: [{ distance: 12.5, azimuth: 45 }],
        },
      })
      expect(segment.ok()).toBe(true)

      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await expect(page.getByText('Segment 1 · Main line')).toBeVisible()
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('segment entry screen has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y entry project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id } = (await response.json()) as { id: number }

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await expect(
        page.getByRole('heading', { name: 'Segment 1', exact: true }),
      ).toBeVisible()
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
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y messages project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id } = (await response.json()) as { id: number }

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
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y leave project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id } = (await response.json()) as { id: number }

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page.getByLabel('Station 1.0 depth (m)').fill('3')
      await page.getByRole('link', { name: '← Back to project' }).click()
      await expect(
        page.getByRole('dialog', { name: 'Leave without saving?' }),
      ).toBeVisible()
      // The dialog fades in, and colours measured part-way through fail the contrast check.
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
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y flagged project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id } = (await response.json()) as { id: number }

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await expect(
        page.getByRole('heading', { name: 'Segment 1', exact: true }),
      ).toBeVisible()
      await page
        .getByRole('button', { name: 'Insert station after Station 1.0' })
        .click()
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

  test('dialog asking before a station is inserted has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y station change project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id } = (await response.json()) as { id: number }

    try {
      await page.goto(`/projects/${id}/segments/new`)
      await page
        .getByRole('button', { name: 'Insert station after Station 1.0' })
        .click()
      await expect(
        page.getByRole('dialog', {
          name: 'Insert a station after Station 1.0?',
        }),
      ).toBeVisible()
      // The dialog fades in, and colours measured part-way through fail the contrast check.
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

  test('import screen showing why a file was refused has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y import refused project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id, name } = (await response.json()) as { id: number; name: string }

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

  test('import screen listing a file’s recordings has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `A11y import list project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    const { id, name } = (await response.json()) as { id: number; name: string }

    try {
      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await importFromMnemo(page)
      await expect(
        page.getByRole('table', { name: 'Recordings' }).getByRole('row'),
      ).toHaveCount(4)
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
