import { expect, test, type Page } from '@playwright/test'

async function waitForCatalogProducts(page: Page) {
  await expect.poll(async () => {
    const response = await page.request.get('/api/v1/catalog/products')
    if (!response.ok()) {
      return 0
    }
    const payload = await response.json() as { items?: Array<{ id: string }> }
    return payload.items?.length ?? 0
  }, { timeout: 20_000 }).toBeGreaterThan(0)
}

test('home add keeps product in compose flow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/api/v1/auth/mock-login?provider=google&returnTo=/')
  await page.waitForURL('**/')

  await waitForCatalogProducts(page)
  await page.reload()
  await page.waitForURL('**/')

  const addButtons = page.locator('[data-testid^="home-"][data-testid$="-add-to-spin"]')
  await expect.poll(async () => addButtons.count(), { timeout: 20_000 }).toBeGreaterThan(0)
  const addButton = addButtons.first()
  const spinNavCount = page.getByTestId('header-nav-spin-count')

  await expect(addButton).toBeVisible()
  await addButton.click()
  await expect(addButton).toHaveAttribute('data-selected', 'true')
  await expect(spinNavCount).toHaveText('1')

  await page.goto('/spin/compose')
  await page.waitForURL('**/spin/compose')
  await expect(page.getByTestId('selected-count')).toHaveText('1')
})
