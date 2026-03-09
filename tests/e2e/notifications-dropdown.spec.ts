import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';

async function loginWithMockProvider(page: Page) {
  const login = await page.request.get('/api/v1/auth/mock-login?provider=google&returnTo=/', {
    maxRedirects: 0,
  });
  expect(login.status()).toBe(302);
  const state = await page.request.storageState();
  const sessionCookie = state.cookies.find((cookie) => cookie.name === 'sb_session');
  expect(sessionCookie).toBeDefined();
  await page.context().addCookies([sessionCookie!]);
  await page.goto('/');
  await expect(page.getByTestId('notifications-bell')).toBeVisible({ timeout: 15000 });
}

async function createSessionCookie(request: APIRequestContext) {
  const login = await request.get('/api/v1/auth/mock-login?provider=google&returnTo=/', {
    maxRedirects: 0,
  });
  const loginCookie = login.headers()['set-cookie'] ?? '';
  const sessionCookieMatch = loginCookie.match(/sb_session=[^;]+/);
  expect(sessionCookieMatch).not.toBeNull();
  return sessionCookieMatch![0];
}

test.describe('Notifications dropdown', () => {
  test('read-all endpoint is available for authenticated users', async ({ request }) => {
    const sessionCookie = await createSessionCookie(request);
    const response = await request.post('/api/v1/notifications/read-all', {
      headers: { cookie: sessionCookie },
    });

    expect(response.status()).toBe(200);
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        updatedCount: expect.any(Number),
      }),
    );
  });

  test('shows localized scrollable list without action buttons', async ({ page }) => {
    const notifications = Array.from({ length: 18 }, (_, index) => ({
      id: `ntf-${index + 1}`,
      type: 'TEST',
      title: `Notification ${index + 1}`,
      body: `Body ${index + 1}`,
      metadata: null,
      read: false,
      readAt: null,
      createdAt: new Date(Date.now() - index * 1000).toISOString(),
    }));

    const unreadCount = notifications.length;

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: notifications,
          unreadCount,
        }),
      });
    });

    await loginWithMockProvider(page);
    await page.getByTestId('notifications-bell').click();

    const list = page.getByTestId('notifications-list');
    await expect(list).toBeVisible();

    const listMetrics = await list.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      overflowY: window.getComputedStyle(element).overflowY,
    }));

    expect(listMetrics.scrollHeight).toBeGreaterThan(listMetrics.clientHeight);
    expect(listMetrics.overflowY).toBe('auto');
    await expect(page.getByTestId('notifications-mark-all-read')).toHaveCount(0);
    await expect(page.getByTestId('notifications-view-all')).toHaveCount(0);
    await expect(page.getByTestId('notifications-actions-on-page-hint')).toBeVisible();
  });

  test('dropdown requests unread preview with explicit cap and shows full preview slice', async ({ page }) => {
    const notifications = Array.from({ length: 80 }, (_, index) => ({
      id: `ntf-cap-${index + 1}`,
      type: 'TEST',
      title: `Notification ${index + 1}`,
      body: `Body ${index + 1}`,
      metadata: null,
      read: false,
      readAt: null,
      createdAt: new Date(Date.now() - index * 1000).toISOString(),
    }));
    const requestedPageSizes: number[] = [];

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      const requestUrl = new URL(route.request().url());
      const requestedPageSize = Number(requestUrl.searchParams.get('pageSize') ?? '0');
      requestedPageSizes.push(requestedPageSize);
      const pageSize = Number.isFinite(requestedPageSize) && requestedPageSize > 0 ? requestedPageSize : 20;

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: notifications.slice(0, pageSize),
          unreadCount: notifications.length,
          total: notifications.length,
          page: 1,
          pageSize,
        }),
      });
    });

    await loginWithMockProvider(page);
    await page.getByTestId('notifications-bell').click();

    const list = page.getByTestId('notifications-list');
    await expect(list).toBeVisible();
    await expect(page.getByTestId('notifications-badge-count')).toHaveText('80');
    await expect(list.locator('[data-testid^="notification-item-"]')).toHaveCount(50);
    expect(requestedPageSizes.length).toBeGreaterThan(0);
    expect(requestedPageSizes.every((size) => size === 50)).toBe(true);
  });

  test('marks notification as read when clicking item in dropdown', async ({ page }) => {
    const notificationId = 'ntf-1';
    let markReadCalled = false;

    await page.route(`**/api/v1/notifications/${notificationId}/read`, async (route: Route) => {
      markReadCalled = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          item: {
            id: notificationId,
            type: 'TEST',
            title: 'Notification 1',
            body: 'Body 1',
            metadata: null,
            read: true,
            readAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        }),
      });
    });

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: notificationId,
              type: 'TEST',
              title: 'Notification 1',
              body: 'Body 1',
              metadata: null,
              read: false,
              readAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
          unreadCount: 1,
        }),
      });
    });

    await loginWithMockProvider(page);
    await page.getByTestId('notifications-bell').click();
    await page.getByTestId(`notification-item-${notificationId}`).click();
    await expect.poll(() => markReadCalled).toBe(true);
  });

  test('dropdown renders only unread notifications', async ({ page }) => {
    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      const requestUrl = new URL(route.request().url());
      expect(requestUrl.searchParams.get('unreadOnly')).toBe('true');

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'ntf-unread',
              type: 'TEST',
              title: 'Unread',
              body: 'Unread body',
              metadata: null,
              read: false,
              readAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
          unreadCount: 1,
        }),
      });
    });

    await loginWithMockProvider(page);
    await page.getByTestId('notifications-bell').click();
    await expect(page.getByTestId('notification-item-ntf-unread')).toBeVisible();
    await expect(page.getByTestId('notification-item-ntf-read')).toHaveCount(0);
  });

  test('empty state dropdown stays positioned near the trigger', async ({ page }) => {
    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [],
          unreadCount: 0,
        }),
      });
    });

    await loginWithMockProvider(page);
    const bell = page.getByTestId('notifications-bell');
    await bell.click();

    const emptyState = page.getByTestId('notifications-empty');
    await expect(emptyState).toBeVisible();
    const menuContent = page.locator('[data-slot="dropdown-menu-content"]').filter({ has: emptyState });

    const bellBox = await bell.boundingBox();
    const menuBox = await menuContent.boundingBox();
    expect(bellBox).not.toBeNull();
    expect(menuBox).not.toBeNull();

    expect(menuBox!.x).toBeGreaterThan(10);
    expect(menuBox!.y).toBeGreaterThan(10);
    expect(Math.abs(menuBox!.x - bellBox!.x)).toBeLessThan(360);
    expect(menuBox!.y).toBeGreaterThanOrEqual(bellBox!.y);
  });

  test('bell badge switches between numeric and dot modes by unread threshold', async ({ page }) => {
    let unreadCount = 999;

    await page.route('**/api/v1/me', async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u-threshold',
            email: 'threshold@example.com',
            name: 'Threshold User',
            roles: ['BUYER'],
          },
          wallet: {
            userId: 'u-threshold',
            balanceBerries: 1200,
            holdBerries: 0,
          },
        }),
      });
    });

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: Array.from({ length: Math.min(unreadCount, 3) }, (_, index) => ({
            id: `ntf-threshold-${index + 1}`,
            type: 'TEST',
            title: `Notification ${index + 1}`,
            body: `Body ${index + 1}`,
            metadata: null,
            read: false,
            readAt: null,
            createdAt: new Date(Date.now() - index * 1_000).toISOString(),
          })),
          unreadCount,
        }),
      });
    });

    await loginWithMockProvider(page);

    await expect(page.getByTestId('notifications-badge-count')).toHaveText('999');
    await expect(page.getByTestId('notifications-badge-dot')).toHaveCount(0);

    unreadCount = 1000;
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expect(page.getByTestId('notifications-badge-dot')).toBeVisible();
    await expect(page.getByTestId('notifications-badge-count')).toHaveCount(0);
  });

  test('header wallet and badge update live without reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    let walletBalance = 1500;
    let unreadCount = 2;

    await page.route('**/api/v1/me', async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u-live',
            email: 'live@example.com',
            name: 'Live User',
            roles: ['BUYER'],
          },
          wallet: {
            userId: 'u-live',
            balanceBerries: walletBalance,
            holdBerries: 0,
          },
        }),
      });
    });

    await page.route('**/api/v1/notifications*', async (route: Route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'ntf-live',
              type: 'TEST',
              title: 'Live notification',
              body: 'Live body',
              metadata: null,
              read: false,
              readAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
          unreadCount,
        }),
      });
    });

    await loginWithMockProvider(page);

    await expect.poll(async () =>
      (await page.getByTestId('header-wallet-balance-value').textContent())?.replace(/\D/g, ''),
    ).toBe('1500');
    await expect(page.getByTestId('notifications-badge-count')).toHaveText('2');

    walletBalance = 1900;
    unreadCount = 14;
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expect.poll(async () =>
      (await page.getByTestId('header-wallet-balance-value').textContent())?.replace(/\D/g, ''),
    ).toBe('1900');
    await expect(page.getByTestId('notifications-badge-count')).toHaveText('14');
    await expect(page.getByTestId('notifications-badge-dot')).toHaveCount(0);
  });

});
