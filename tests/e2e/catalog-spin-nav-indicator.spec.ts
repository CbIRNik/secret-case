import { expect, test, type Page } from '@playwright/test'

async function loginWithMockProvider(page: Page, returnTo: string) {
  const searchParams = new URLSearchParams({
    provider: 'google',
    returnTo,
  })
  const loginResponse = await page.request.get(`/api/v1/auth/mock-login?${searchParams.toString()}`, {
    maxRedirects: 0,
  })
  expect(loginResponse.status()).toBe(302)

  const state = await page.request.storageState()
  const sessionCookie = state.cookies.find((cookie) => cookie.name === 'sb_session')
  expect(sessionCookie).toBeDefined()

  await page.context().addCookies([sessionCookie!])
  await page.goto(returnTo)
}

async function waitForCatalogProducts(page: Page) {
  await expect.poll(async () => {
    const response = await page.request.get('/api/v1/catalog/products')
    if (!response.ok()) {
      return 0
    }
    const payload = await response.json() as { items?: Array<{ id: string }> }
    return payload.items?.length ?? 0
  }, { timeout: 20_000 }).toBeGreaterThan(0)
  await page.reload()
}

test('catalog add shows toast and spin nav counter', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await loginWithMockProvider(page, '/catalog')
  await waitForCatalogProducts(page)

  const addButtons = page.locator('[data-testid$="-add-to-spin"]')
  const firstAddButton = addButtons.first()
  const secondAddButton = addButtons.nth(1)
  const spinNavCount = page.getByTestId('header-nav-spin-count')

  await expect(firstAddButton).toBeVisible()
  await firstAddButton.click()
  await page.waitForURL('**/catalog')
  await expect(firstAddButton).toHaveAttribute('data-selected', 'true')
  await expect(page.getByText(/Item added to spin|Товар добавлен в спин/i).first()).toBeVisible()
  await expect(spinNavCount).toHaveText('1')

  await expect(secondAddButton).toBeVisible()
  await secondAddButton.click()
  await page.waitForURL('**/catalog')
  await expect(secondAddButton).toHaveAttribute('data-selected', 'true')
  await expect(spinNavCount).toHaveText('2')
})

test('catalog add updates bottom nav counter on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginWithMockProvider(page, '/catalog')
  await waitForCatalogProducts(page)

  const addButton = page.locator('[data-testid$="-add-to-spin"]').first()
  const bottomSpinCount = page.getByTestId('bottom-nav-spin-count')

  await expect(addButton).toBeVisible()
  await addButton.click()
  await expect(addButton).toHaveAttribute('data-selected', 'true')
  await expect(bottomSpinCount).toHaveText('1')
})
