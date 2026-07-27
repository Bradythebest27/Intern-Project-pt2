import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('390px mobile workflow has no horizontal page overflow', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Mobile-project validation only.')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/overview')
  await expect(page.getByRole('heading', { name: 'Executive Overview' })).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true)

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await expect(page.getByLabel('Primary navigation')).toBeVisible()
  await page.getByRole('link', { name: 'Events' }).click()
  await expect(page.getByRole('heading', { name: 'Event Lab' })).toBeVisible()
  await expect(
    page.getByText('For research and educational purposes only. Not investment advice.'),
  ).toBeVisible()

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
