import { expect, test, type APIRequestContext } from '@playwright/test';

const providerIds = ['google', 'github', 'yandex', 'telegram'] as const;

async function expectMockLoginRedirect(
  request: APIRequestContext,
  provider: (typeof providerIds)[number],
) {
  const response = await request.get(`/api/v1/auth/mock-login?provider=${provider}&returnTo=/`, {
    maxRedirects: 0,
  });

  expect(response.status()).toBe(302);
  expect(response.headers()['set-cookie']).toContain('sb_session=');
}

test.describe('Auth providers', () => {
  test('providers endpoint enables all oauth providers in mock mode', async ({ request }) => {
    const response = await request.get('/api/v1/auth/providers');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.mode).toBe('mock');
    expect(body.providers).toEqual(
      expect.arrayContaining(
        providerIds.map((providerId) => expect.objectContaining({ id: providerId, enabled: true })),
      ),
    );
  });

  test('login dialog renders all provider buttons in mock mode', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-open-login').click();

    for (const providerId of providerIds) {
      await expect(page.locator(`[data-testid="auth-login-${providerId}"]`)).toBeVisible();
    }
  });

  test('redirect to auth dialog from protected route shows all provider buttons in mock mode', async ({
    page,
  }) => {
    await page.goto('/spin/compose');
    await page.waitForURL('**/?auth=register**');

    for (const providerId of providerIds) {
      await expect(page.locator(`[data-testid="auth-login-${providerId}"]`)).toBeVisible();
    }

    await expect(page.getByTestId('auth-login-seller')).toBeVisible();
  });

  for (const providerId of providerIds) {
    test(`mock-login supports ${providerId} provider`, async ({ request }) => {
      await expectMockLoginRedirect(request, providerId);
    });
  }

  test('mock logout endpoint clears sb_session and unauthenticates session', async ({ request }) => {
    const login = await request.get('/api/v1/auth/mock-login?provider=google&returnTo=/', {
      maxRedirects: 0,
    });
    const loginCookie = login.headers()['set-cookie'];
    expect(loginCookie).toContain('sb_session=');
    const sessionCookieMatch = loginCookie.match(/sb_session=[^;]+/);
    expect(sessionCookieMatch).not.toBeNull();
    const sessionCookie = sessionCookieMatch![0];

    const sessionBefore = await request.get('/api/v1/auth/session', {
      headers: { cookie: sessionCookie },
    });
    expect(sessionBefore.status()).toBe(200);
    await expect(sessionBefore.json()).resolves.toEqual(
      expect.objectContaining({ authenticated: true }),
    );

    const logout = await request.post('/api/v1/auth/logout', {
      headers: { cookie: sessionCookie },
    });
    expect(logout.status()).toBe(200);
    await expect(logout.json()).resolves.toEqual({ ok: true });
    expect(logout.headers()['set-cookie']).toContain('sb_session=;');

    const sessionAfter = await request.get('/api/v1/auth/session', {
      headers: { cookie: 'sb_session=' },
    });
    expect(sessionAfter.status()).toBe(200);
    await expect(sessionAfter.json()).resolves.toEqual({ authenticated: false });
  });
});
