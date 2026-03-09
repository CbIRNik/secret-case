import { expect, test, type Page, type Route } from '@playwright/test'

async function loginWithMockProvider(page: Page) {
  const login = await page.request.get('/api/v1/auth/mock-login?provider=google&returnTo=/', {
    maxRedirects: 0,
  })
  expect(login.status()).toBe(302)
  const state = await page.request.storageState()
  const sessionCookie = state.cookies.find((cookie) => cookie.name === 'sb_session')
  expect(sessionCookie).toBeDefined()
  await page.context().addCookies([sessionCookie!])
  await page.goto('/')
}

test.describe('Profile notifications page', () => {
  test('opens directly and supports single-read and mark-all', async ({ page }) => {
    let notifications = Array.from({ length: 32 }, (_, index) => ({
      id: `row-${index + 1}`,
      type: 'TEST',
      title: `Notification ${index + 1}`,
      body: `Body ${index + 1}`,
      metadata: null,
      read: false,
      readAt: null,
      createdAt: new Date(Date.now() - index * 2_000).toISOString(),
    }))

    await page.route('**/api/v1/notifications/read-all', async (route: Route) => {
      notifications = notifications.map((item) => ({
        ...item,
        read: true,
        readAt: new Date().toISOString(),
      }))
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ updatedCount: notifications.length }),
      })
    })

    await page.route('**/api/v1/notifications/*/read', async (route: Route) => {
      const id = route.request().url().split('/').slice(-2)[0]
      notifications = notifications.map((item) =>
        item.id === id
          ? { ...item, read: true, readAt: new Date().toISOString() }
          : item,
      )
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          item: notifications.find((notification) => notification.id === id),
        }),
      })
    })

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue()
        return
      }

      const requestUrl = new URL(route.request().url())
      const unreadOnly = requestUrl.searchParams.get('unreadOnly') === 'true'
      const page = Number(requestUrl.searchParams.get('page') ?? '1')
      const pageSize = Number(requestUrl.searchParams.get('pageSize') ?? '5')
      const sourceItems = unreadOnly ? notifications.filter((item) => !item.read) : notifications
      const start = Math.max(0, (Math.max(1, page) - 1) * Math.max(1, pageSize))
      const pagedItems = sourceItems.slice(start, start + Math.max(1, pageSize))
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: pagedItems,
          unreadCount: notifications.filter((item) => !item.read).length,
          total: sourceItems.length,
          page: Math.max(1, page),
          pageSize: Math.max(1, pageSize),
        }),
      })
    })

    await loginWithMockProvider(page)
    await page.goto('/profile/notifications')
    await expect(page).toHaveURL(/\/profile\/notifications/)
    await expect(page.getByTestId('profile-notifications-loading')).toHaveCount(0, { timeout: 15000 })
    await expect(page.locator('[data-testid^="profile-notification-row-"]')).toHaveCount(5)
    await expect(page.getByTestId('profile-notification-row-row-6')).toHaveCount(0)
    await page.locator('[data-slot="pagination-next"]').click()
    await expect(page.getByTestId('profile-notification-row-row-6')).toBeVisible()
    await expect(page.locator('[data-testid^="profile-notification-row-"]')).toHaveCount(5)
    await page.locator('[data-slot="pagination-previous"]').click()
    await expect(page.getByTestId('profile-notification-row-row-6')).toHaveCount(0)

    await page.getByTestId('profile-notification-read-row-1').click()
    await expect(page.getByTestId('profile-notification-read-row-1')).toHaveCount(0)

    await page.getByTestId('profile-notifications-mark-all').click()
    await expect(page.getByTestId('profile-notifications-mark-all')).toHaveCount(0)
    await page.getByTestId('profile-notifications-filter-unread').click()
    await expect(page.locator('[data-testid^="profile-notification-row-"]')).toHaveCount(0)
  })

  test('shows empty state when list is empty', async ({ page }) => {
    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue()
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [],
          unreadCount: 0,
          total: 0,
          page: 1,
          pageSize: 5,
        }),
      })
    })

    await loginWithMockProvider(page)
    await page.goto('/profile/notifications')
    await expect(page.getByTestId('profile-notifications-loading')).toHaveCount(0, { timeout: 15000 })
    await expect(page.getByTestId('profile-notifications-empty')).toBeVisible()
  })

  test('keeps header visible when profile dropdown opens after scroll', async ({ page }) => {
    await loginWithMockProvider(page)
    await page.goto('/profile/notifications')
    await expect(page.getByTestId('profile-notifications-loading')).toHaveCount(0, { timeout: 15000 })

    const header = page.getByTestId('app-header')
    await expect(header).toBeVisible()

    await page.mouse.wheel(0, 220)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)

    const beforeOpenBox = await header.boundingBox()
    expect(beforeOpenBox).not.toBeNull()

    await page.getByTestId('profile-menu-trigger').click()
    await expect(page.getByTestId('profile-menu-content')).toBeVisible()
    await expect(header).toBeVisible()

    const openedBox = await header.boundingBox()
    expect(openedBox).not.toBeNull()
    expect(Math.abs((openedBox?.y ?? 0) - (beforeOpenBox?.y ?? 0))).toBeLessThanOrEqual(1)

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('profile-menu-content')).toHaveCount(0)

    await page.mouse.wheel(0, -220)
    await expect(header).toBeVisible()
    const afterCloseBox = await header.boundingBox()
    expect(afterCloseBox).not.toBeNull()
    expect(Math.abs((afterCloseBox?.y ?? 0) - (beforeOpenBox?.y ?? 0))).toBeLessThanOrEqual(1)
  })
})
