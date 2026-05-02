import { expect, test } from '@playwright/test'

test('home cta opens the case builder', async ({ page }) => {
  await page.goto('/api/v1/auth/mock-login?provider=google&returnTo=/', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForURL('**/')

  await expect(page.getByTestId('home-hero-cta')).toBeVisible()
  await page.getByTestId('home-hero-cta').click()
  await page.waitForURL('**/spin/compose')
  await expect(page.getByTestId('spin-compose-secondary-header')).toBeVisible()
})
