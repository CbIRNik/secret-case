import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('Catalog moderation API', () => {
  test('seller can create and update own product', async ({ request }) => {
    await mockLogin(request, 'SELLER');

    const createResponse = await request.post('/api/v1/catalog/products', {
      data: {
        title: 'Seller Product 1',
        priceMinor: 1234,
      },
    });
    expect(createResponse.status()).toBe(200);
    const created = await createResponse.json();
    expect(created.item.title).toBe('Seller Product 1');
    expect(created.item.status).toBe('ACTIVE');
    expect(created.item.version).toBe(1);

    const patchResponse = await request.patch(`/api/v1/catalog/products/${created.item.id}`, {
      data: {
        title: 'Seller Product Updated',
        priceMinor: 1400,
      },
    });
    expect(patchResponse.status()).toBe(200);
    const patched = await patchResponse.json();
    expect(patched.item.title).toBe('Seller Product Updated');
    expect(patched.item.priceMinor).toBe(1400);
    expect(patched.item.version).toBe(2);

    const sellerListResponse = await request.get('/api/v1/catalog/seller/products');
    expect(sellerListResponse.status()).toBe(200);
    const sellerList = await sellerListResponse.json();
    expect((sellerList.items as Array<{ id: string }>).some((item) => item.id === created.item.id)).toBeTruthy();
  });

  test('moderator can block product and buyer gets PRODUCT_BLOCKED conflict', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const createResponse = await request.post('/api/v1/catalog/products', {
      data: {
        title: 'Seller Product For Moderation',
        priceMinor: 777,
      },
    });
    expect(createResponse.status()).toBe(200);
    const created = await createResponse.json();
    const productId = created.item.id as string;

    await mockLogin(request, 'MODERATOR');
    const blockResponse = await request.post(`/api/v1/catalog/products/${productId}/block`);
    expect(blockResponse.status()).toBe(200);

    await mockLogin(request, 'BUYER');
    const quoteResponse = await request.post('/api/v1/spins/quote', {
      data: {
        productIds: [productId],
      },
    });
    expect(quoteResponse.status()).toBe(409);
    const quoteBody = await quoteResponse.json();
    expect(quoteBody.conflict.code).toBe('PRODUCT_BLOCKED');
  });

  test('seller cannot block product', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const response = await request.post('/api/v1/catalog/products/prd_1/block');
    expect(response.status()).toBe(403);
  });

  test('seller submits change request and moderator approves with version increment', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const createResponse = await request.post('/api/v1/catalog/products', {
      data: {
        title: 'Seller Product For Change Request',
        priceMinor: 2000,
      },
    });
    expect(createResponse.status()).toBe(200);
    const created = await createResponse.json();

    const crResponse = await request.post('/api/v1/catalog/change-requests', {
      data: {
        productId: created.item.id,
        title: 'Seller Product CR Updated',
        priceMinor: 2450,
      },
    });
    expect(crResponse.status()).toBe(200);
    const changeRequest = await crResponse.json();
    expect(changeRequest.item.status).toBe('PENDING');

    await mockLogin(request, 'MODERATOR');
    const queueResponse = await request.get('/api/v1/catalog/moderation/change-requests');
    expect(queueResponse.status()).toBe(200);
    const queue = await queueResponse.json();
    const queued = (queue.items as Array<{ id: string; productId: string }>).find((item) => item.id === changeRequest.item.id);
    expect(queued?.productId).toBe(created.item.id);

    const approveResponse = await request.post(`/api/v1/catalog/moderation/change-requests/${changeRequest.item.id}/approve`);
    expect(approveResponse.status()).toBe(200);
    const approved = await approveResponse.json();
    expect(approved.request.status).toBe('APPROVED');
    expect(approved.product.title).toBe('Seller Product CR Updated');
    expect(approved.product.priceMinor).toBe(2450);
    expect(approved.product.version).toBe(created.item.version + 1);
  });

  test('moderator can reject change request with reason', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const createResponse = await request.post('/api/v1/catalog/products', {
      data: {
        title: 'Reject Change Request Product',
        priceMinor: 3000,
      },
    });
    expect(createResponse.status()).toBe(200);
    const created = await createResponse.json();

    const crResponse = await request.post('/api/v1/catalog/change-requests', {
      data: {
        productId: created.item.id,
        priceMinor: 3333,
      },
    });
    expect(crResponse.status()).toBe(200);
    const changeRequest = await crResponse.json();

    await mockLogin(request, 'MODERATOR');
    const rejectResponse = await request.post(`/api/v1/catalog/moderation/change-requests/${changeRequest.item.id}/reject`, {
      data: { reason: 'Price does not match policy' },
    });
    expect(rejectResponse.status()).toBe(200);
    const rejected = await rejectResponse.json();
    expect(rejected.request.status).toBe('REJECTED');
    expect(rejected.request.rejectReason).toBe('Price does not match policy');
  });
});
