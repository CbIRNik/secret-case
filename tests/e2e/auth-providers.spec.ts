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
    await page.getByRole('button', { name: 'Sign In' }).click();

    for (const providerId of providerIds) {
      await expect(page.locator(`[data-testid="auth-login-${providerId}"]`)).toBeVisible();
    }
  });

  for (const providerId of providerIds) {
    test(`mock-login supports ${providerId} provider`, async ({ request }) => {
      await expectMockLoginRedirect(request, providerId);
    });
  }
});
