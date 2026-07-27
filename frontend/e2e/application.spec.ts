import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const routes = [
  ['/overview', 'Executive Overview'],
  ['/scores', 'Priced-In Score'],
  ['/regimes', 'Market Regimes'],
  ['/events', 'Event Lab'],
  ['/derivatives', 'Derivative Diagnostics'],
  ['/budget-backlog', 'Budget & Backlog'],
  ['/valuation', 'Historical Valuation'],
  ['/custom-research', 'Custom Ticker Research'],
  ['/scenarios', 'Scenario Studio'],
  ['/data-quality', 'Data Quality & Methodology'],
  ['/memo', 'Memo & Export Center'],
] as const

test('every analytical route loads from local seeded APIs', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The compact layout has a dedicated workflow.')
  const externalRequests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      externalRequests.push(request.url())
    }
  })

  for (const [path, heading] of routes) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(
      page.getByText('For research and educational purposes only. Not investment advice.'),
    ).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
  expect(externalRequests, 'demo-mode browser traffic must stay local').toEqual([])
})

test('overview meets automated accessibility checks', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Desktop and mobile are scanned separately.')
  await page.goto('/overview')
  await expect(page.getByRole('heading', { name: 'Executive Overview' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('stale fallback remains explicit and discoverable', async ({ page }) => {
  await page.route('**/api/analysis/overview**', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    body.status = {
      ...body.status,
      mode: 'stale',
      cache_age_seconds: 172800,
      warning: 'Upstream provider unavailable; stale cache used.',
    }
    await route.fulfill({ response, json: body })
  })
  try {
    await page.goto('/overview')
    await expect(page.getByText('Stale fallback')).toBeVisible()
    await expect(page.getByText(/stale cache used/i)).toBeVisible()
  } finally {
    await page.unrouteAll({ behavior: 'wait' })
  }
})

test('unknown routes provide a safe recovery path', async ({ page }) => {
  await page.goto('/does-not-exist')
  await expect(page.getByRole('heading', { name: 'Research view not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Executive Overview' }).click()
  await expect(page).toHaveURL(/\/overview/)
})
