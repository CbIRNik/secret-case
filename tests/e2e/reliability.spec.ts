import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('Reliability: idempotency and anti-fraud', () => {
  test('gift redeem requires Idempotency-Key header', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const response = await request.post('/api/v1/gifts/redeem', {
      data: { code: 'GIFT50' },
    });
    expect(response.status()).toBe(400);
  });

  test('gift redeem is idempotent for same key', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const key = 'gift-redeem-idempotent-1';

    const first = await request.post('/api/v1/gifts/redeem', {
      headers: { 'Idempotency-Key': key },
      data: { code: 'GIFT50' },
    });
    expect(first.status()).toBe(200);
    const firstBody = await first.json();

    const second = await request.post('/api/v1/gifts/redeem', {
      headers: { 'Idempotency-Key': key },
      data: { code: 'GIFT50' },
    });
    expect(second.status()).toBe(200);
    const secondBody = await second.json();

    expect(secondBody.code).toBe(firstBody.code);
    expect(secondBody.remainingUses).toBe(firstBody.remainingUses);
  });

  test('anti-fraud mock can reject spin execution', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const catalogResponse = await request.get('/api/v1/catalog/products');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    const productIds = (catalog.items as Array<{ id: string }>).slice(0, 2).map((item) => item.id);

    const response = await request.post('/api/v1/spins', {
      headers: {
        'Idempotency-Key': 'anti-fraud-reject-spin',
        'X-Antifraud-Mock': 'reject',
      },
      data: {
        productIds,
      },
    });

    expect(response.status()).toBe(429);
  });

  test('anti-fraud blocks too large topup', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const response = await request.post('/api/v1/wallet/topups', {
      headers: {
        'Idempotency-Key': 'anti-fraud-topup',
      },
      data: {
        amountMoneyMinor: 9_000_000,
        currency: 'RUB',
      },
    });
    expect(response.status()).toBe(429);
  });
});
