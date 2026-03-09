import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR' = 'BUYER') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

async function getCsrfHeaders(request: APIRequestContext) {
  const state = await request.storageState();
  const csrfToken = state.cookies.find((cookie) => cookie.name === 'sb_csrf')?.value;
  expect(csrfToken).toBeTruthy();
  return {
    'X-CSRF-Token': csrfToken as string,
  };
}

test.describe('Payments: topup intent, webhook and limits', () => {
  test('create topup returns payment intent from provider', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const csrfHeaders = await getCsrfHeaders(request);

    const response = await request.post('/api/v1/wallet/topups', {
      headers: {
        ...csrfHeaders,
        'Idempotency-Key': 'payments-create-topup-intent',
        'X-Antifraud-Mock': 'allow',
      },
      data: {
        amountMoneyMinor: 1_500,
        currency: 'RUB',
      },
    });

    expect(response.status()).toBe(200);
    const body = await response.json();

    expect(body.topup.id).toEqual(expect.any(String));
    expect(body.topup.id.length).toBeGreaterThan(0);
    expect(body.topup.status).toBe('PENDING');
    expect(body.topup.amountMoneyMinor).toBe(1_500);
    expect(body.topup.currency).toBe('RUB');
    expect(body.topup.providerPaymentId).toBe(body.paymentIntent.id);

    expect(body.paymentIntent.provider).toBe('mock');
    expect(body.paymentIntent.status).toBe('requires_confirmation');
    expect(body.paymentIntent.id).toBe(`mock_pi_${body.topup.id}`);
  });

  test('payment webhook commits topup and credits wallet ledger', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const csrfHeaders = await getCsrfHeaders(request);

    const walletBeforeResponse = await request.get('/api/v1/wallet');
    expect(walletBeforeResponse.status()).toBe(200);
    const walletBefore = await walletBeforeResponse.json();

    const createTopupResponse = await request.post('/api/v1/wallet/topups', {
      headers: {
        ...csrfHeaders,
        'Idempotency-Key': 'payments-webhook-topup-create',
        'X-Antifraud-Mock': 'allow',
      },
      data: {
        amountMoneyMinor: 1_700,
        currency: 'RUB',
      },
    });
    expect(createTopupResponse.status()).toBe(200);
    const created = await createTopupResponse.json();

    const webhookResponse = await request.post('/api/v1/payments', {
      headers: csrfHeaders,
      data: {
        type: 'payment_succeeded',
        topupId: created.topup.id,
      },
    });

    expect(webhookResponse.status()).toBe(200);
    await expect(webhookResponse.json()).resolves.toMatchObject({
      ok: true,
      provider: 'mock',
      topupId: created.topup.id,
      status: 'SUCCEEDED',
    });

    const walletAfterResponse = await request.get('/api/v1/wallet');
    expect(walletAfterResponse.status()).toBe(200);
    const walletAfter = await walletAfterResponse.json();
    expect(created.topup.berriesCredited).toBeCloseTo(1.7, 2);
    expect(walletAfter.balanceBerries).toBeCloseTo(walletBefore.balanceBerries + created.topup.berriesCredited, 2);

    const ledgerResponse = await request.get('/api/v1/wallet/ledger?limit=5');
    expect(ledgerResponse.status()).toBe(200);
    const ledger = await ledgerResponse.json();

    const topupEntry = (ledger.items as Array<{ externalRef?: string; type: string; reason: string; amountBerries: number }>).find(
      (item) => item.externalRef === created.topup.id,
    );
    expect(topupEntry).toBeTruthy();
    expect(topupEntry.type).toBe('CREDIT');
    expect(topupEntry.reason).toBe('TOPUP');
    expect(topupEntry.amountBerries).toBeCloseTo(created.topup.berriesCredited, 2);

    const notificationsResponse = await request.get('/api/v1/notifications?unreadOnly=true&page=1&pageSize=20');
    expect(notificationsResponse.status()).toBe(200);
    const notificationsBody = await notificationsResponse.json();
    const topupNotification = (
      notificationsBody.items as Array<{ type: string; metadata?: { topupId?: string; berriesCredited?: number } }>
    ).find((item) => item.type === 'WALLET_TOPUP_CONFIRMED' && item.metadata?.topupId === created.topup.id);
    expect(topupNotification).toBeTruthy();
    expect(topupNotification?.metadata?.berriesCredited).toBeCloseTo(created.topup.berriesCredited, 2);
  });

  test('webhook with unsupported payload returns 400', async ({ request }) => {
    const response = await request.post('/api/v1/payments', {
      data: {
        type: 'unknown_event',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('topup min/max limits behavior follows runtime toggle', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const csrfHeaders = await getCsrfHeaders(request);

    const response = await request.post('/api/v1/wallet/topups', {
      headers: {
        ...csrfHeaders,
        'Idempotency-Key': 'payments-limits-toggle-check',
        'X-Antifraud-Mock': 'allow',
      },
      data: {
        amountMoneyMinor: 500,
        currency: 'RUB',
      },
    });

    if (process.env.TOPUP_LIMITS_ENABLED === 'true') {
      expect(response.status()).toBe(422);
      const body = await response.json();
      expect(String(body.statusMessage ?? body.message ?? '')).toContain('>=');
      return;
    }

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.topup.amountMoneyMinor).toBe(500);
  });

  test('different users can reuse the same topup idempotency key', async ({ playwright, baseURL }) => {
    const firstUserRequest = await playwright.request.newContext({ baseURL });
    const secondUserRequest = await playwright.request.newContext({ baseURL });

    try {
      await mockLogin(firstUserRequest, 'BUYER');
      await mockLogin(secondUserRequest, 'BUYER');

      const [firstHeaders, secondHeaders] = await Promise.all([
        getCsrfHeaders(firstUserRequest),
        getCsrfHeaders(secondUserRequest),
      ]);

      const sharedIdempotencyKey = 'payments-shared-topup-idempotency-key';
      const [firstResponse, secondResponse] = await Promise.all([
        firstUserRequest.post('/api/v1/wallet/topups', {
          headers: {
            ...firstHeaders,
            'Idempotency-Key': sharedIdempotencyKey,
            'X-Antifraud-Mock': 'allow',
          },
          data: {
            amountMoneyMinor: 1_100,
            currency: 'RUB',
          },
        }),
        secondUserRequest.post('/api/v1/wallet/topups', {
          headers: {
            ...secondHeaders,
            'Idempotency-Key': sharedIdempotencyKey,
            'X-Antifraud-Mock': 'allow',
          },
          data: {
            amountMoneyMinor: 1_200,
            currency: 'RUB',
          },
        }),
      ]);

      expect(firstResponse.status()).toBe(200);
      expect(secondResponse.status()).toBe(200);

      const firstBody = await firstResponse.json();
      const secondBody = await secondResponse.json();

      expect(firstBody.topup.id).not.toBe(secondBody.topup.id);
      expect(firstBody.topup.amountMoneyMinor).toBe(1_100);
      expect(secondBody.topup.amountMoneyMinor).toBe(1_200);
    } finally {
      await Promise.all([firstUserRequest.dispose(), secondUserRequest.dispose()]);
    }
  });
});
