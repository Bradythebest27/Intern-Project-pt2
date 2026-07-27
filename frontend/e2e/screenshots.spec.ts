import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'

const output = resolve(import.meta.dirname, '../../artifacts/screenshots')

test('@screenshot capture reviewed desktop and mobile states', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'The screenshot script controls both viewports.')
  await mkdir(output, { recursive: true })
  await page.emulateMedia({ reducedMotion: 'reduce' })

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/overview')
  await expect(page.getByRole('heading', { name: 'Executive Overview' })).toBeVisible()
  await expect(page.locator('[data-chart-ready="true"]').first()).toBeVisible()
  await page.screenshot({ path: resolve(output, 'overview-desktop.png'), fullPage: true })

  await page.goto('/events')
  await expect(page.getByRole('heading', { name: 'Event Lab' })).toBeVisible()
  await expect(page.locator('[data-chart-ready="true"]').first()).toBeVisible()
  await page.screenshot({ path: resolve(output, 'event-lab-desktop.png'), fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/overview')
  await expect(page.getByRole('heading', { name: 'Executive Overview' })).toBeVisible()
  await expect(page.locator('[data-chart-ready="true"]').first()).toBeVisible()
  await page.screenshot({ path: resolve(output, 'overview-mobile-390.png'), fullPage: true })
})
