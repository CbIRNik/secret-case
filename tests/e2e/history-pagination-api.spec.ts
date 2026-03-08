import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLoginBuyer(request: APIRequestContext) {
  const response = await request.get('/api/v1/auth/mock-login?provider=google&role=BUYER&returnTo=/', {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('History pagination API', () => {
  test('returns paged spin history with meta', async ({ request }) => {
    await mockLoginBuyer(request);

    const catalogResponse = await request.get('/api/v1/catalog/products');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    const productIds = (catalog.items as Array<{ id: string }>).slice(0, 2).map((item) => item.id);

    for (let i = 0; i < 3; i += 1) {
      const quoteResponse = await request.post('/api/v1/spins/quote', {
        data: { productIds },
      });
      expect(quoteResponse.status()).toBe(200);
      const quote = await quoteResponse.json();

      const spinResponse = await request.post('/api/v1/spins', {
        headers: {
          'Idempotency-Key': `history-paging-spin-${i}`,
        },
        data: {
          productIds,
          quoteToken: quote.quoteToken,
        },
      });
      expect(spinResponse.status()).toBe(200);
    }

    const page1 = await request.get('/api/v1/me/history/spins?page=1&pageSize=2');
    expect(page1.status()).toBe(200);
    const body1 = await page1.json();
    expect(body1.items.length).toBe(2);
    expect(body1.meta.page).toBe(1);
    expect(body1.meta.pageSize).toBe(2);
    expect(body1.meta.total).toBeGreaterThanOrEqual(3);
    expect(body1.meta.hasMore).toBe(true);

    const page2 = await request.get('/api/v1/me/history/spins?page=2&pageSize=2');
    expect(page2.status()).toBe(200);
    const body2 = await page2.json();
    expect(body2.items.length).toBeGreaterThanOrEqual(1);
    expect(body2.meta.page).toBe(2);
  });

  test('returns spin history details by id', async ({ request }) => {
    await mockLoginBuyer(request);

    const catalogResponse = await request.get('/api/v1/catalog/products');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    const productIds = (catalog.items as Array<{ id: string }>).slice(0, 3).map((item) => item.id);

    const quoteResponse = await request.post('/api/v1/spins/quote', {
      data: { productIds },
    });
    expect(quoteResponse.status()).toBe(200);
    const quote = await quoteResponse.json();

    const spinResponse = await request.post('/api/v1/spins', {
      headers: {
        'Idempotency-Key': 'history-details-spin-1',
      },
      data: {
        productIds,
        quoteToken: quote.quoteToken,
      },
    });
    expect(spinResponse.status()).toBe(200);
    const spinBody = (await spinResponse.json()) as { spin: { id: string } };

    const detailResponse = await request.get(`/api/v1/me/history/spins/${spinBody.spin.id}`);
    expect(detailResponse.status()).toBe(200);
    const detailBody = await detailResponse.json();
    expect(detailBody.spin.id).toBe(spinBody.spin.id);
    expect(detailBody.spin.items.length).toBeGreaterThan(0);
    expect(detailBody.spin.winningItem.title).toBeTruthy();
    expect(typeof detailBody.spin.finalPriceBerries).toBe('number');
    expect(typeof detailBody.spin.commissionBerries).toBe('number');
    expect(typeof detailBody.spin.discountBerries).toBe('number');
    expect(typeof detailBody.spin.items[0].priceMinor).toBe('number');
  });
});
