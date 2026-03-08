import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLoginBuyer(request: APIRequestContext) {
  const response = await request.get('/api/v1/auth/mock-login?provider=google&role=BUYER&returnTo=/', {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('Spin conflicts', () => {
  test('quote returns PRODUCT_REMOVED for unknown product id', async ({ request }) => {
    await mockLoginBuyer(request);

    const response = await request.post('/api/v1/spins/quote', {
      data: {
        productIds: ['missing_product'],
      },
    });

    expect(response.status()).toBe(409);
    const body = await response.json();
    expect(body.conflict.code).toBe('PRODUCT_REMOVED');
  });

  test('execute returns PRICE_CHANGED for mismatched quoteToken', async ({ request }) => {
    await mockLoginBuyer(request);

    const catalogResponse = await request.get('/api/v1/catalog/products');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    const productIds = (catalog.items as Array<{ id: string }>).slice(0, 2).map((item) => item.id);

    const quoteResponse = await request.post('/api/v1/spins/quote', {
      headers: {
        'x-antifraud-mock': 'allow',
      },
      data: {
        productIds,
      },
    });
    expect(quoteResponse.status()).toBe(200);
    const quote = await quoteResponse.json();

    const executeResponse = await request.post('/api/v1/spins', {
      headers: {
        'Idempotency-Key': 'price-change-conflict',
        'x-antifraud-mock': 'allow',
      },
      data: {
        productIds,
        quoteToken: `${quote.quoteToken}-changed`,
      },
    });

    expect(executeResponse.status()).toBe(409);
    const body = await executeResponse.json();
    expect(body.conflict.code).toBe('PRICE_CHANGED');
  });
});
