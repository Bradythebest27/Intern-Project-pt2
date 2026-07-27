import { expect, test } from '@playwright/test'

test('global benchmark and universe persist across routes and reloads', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === 'mobile',
    'Global controls use a compact presentation on mobile.',
  )
  await page.goto('/overview')
  await page.getByLabel('Selected benchmark').selectOption('ITA')
  await expect(page).toHaveURL(/benchmark=ITA/)

  await page.getByRole('button', { name: /Universe 6 equities/i }).click()
  await page.getByRole('menuitemcheckbox', { name: 'RHM.DE' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Universe 5 equities/i })).toBeVisible()
  await expect(page).toHaveURL(/tickers=LMT%2CRTX%2CNOC%2CGD%2CBA.L/)

  await page.getByRole('link', { name: 'Score' }).click()
  await expect(page.getByRole('heading', { name: 'Priced-In Score' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Selected benchmark')).toHaveValue('ITA')
  await expect(page.getByRole('button', { name: /Universe 5 equities/i })).toBeVisible()
})

test('command palette supports keyboard-first route navigation', async ({ page }) => {
  await page.goto('/overview')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByLabel('Command search').fill('Event Lab')
  await page.getByRole('button', { name: /Event Lab/i }).click()
  await expect(page).toHaveURL(/\/events/)
  await expect(page.getByRole('heading', { name: 'Event Lab' })).toBeVisible()
})

test('memo and custom reports produce client-side downloads', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Downloads are covered in the desktop browser.')
  await page.goto('/memo')
  await page.getByRole('button', { name: /generate current memo/i }).click()
  await expect(
    page.getByRole('heading', { name: /Defense Risk Premium Intelligence/i }),
  ).toBeVisible()
  const [memoDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Markdown', exact: true }).click(),
  ])
  expect(memoDownload.suggestedFilename()).toBe('drpi-research-memo.md')

  await page.goto('/custom-research')
  await page.getByLabel('Custom research ticker').fill('RTX')
  await page.getByRole('button', { name: 'Run research' }).click()
  await expect(page.getByText(/This deterministic report compares RTX/i)).toBeVisible()
  const [customDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Markdown', exact: true }).click(),
  ])
  expect(customDownload.suggestedFilename()).toBe('RTX-research.md')
})
