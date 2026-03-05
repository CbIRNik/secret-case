import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('RBAC API', () => {
  test('buyer cannot create issuer gift code', async ({ request }) => {
    await mockLogin(request, 'BUYER');

    const response = await request.post('/api/v1/issuer/gifts', {
      data: {
        maxUses: 1,
        discountBerries: 20,
      },
    });

    expect(response.status()).toBe(403);
  });

  test('seller cannot run buyer spin quote', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const catalogResponse = await request.get('/api/v1/catalog/products');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    const productIds = (catalog.items as Array<{ id: string }>).slice(0, 2).map((item) => item.id);

    const response = await request.post('/api/v1/spins/quote', {
      data: {
        productIds,
      },
    });

    expect(response.status()).toBe(403);
  });

  test('unauthorized user cannot execute spin', async ({ request }) => {
    const response = await request.post('/api/v1/spins', {
      headers: {
        'Idempotency-Key': 'unauthorized-spin',
      },
      data: {
        productIds: ['p1', 'p2'],
      },
    });

    expect(response.status()).toBe(401);
  });
});
