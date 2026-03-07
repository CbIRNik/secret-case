import { expect, test } from '@playwright/test';

async function buildCsrfHeaders(context: { cookies: (urls?: string | string[]) => Promise<Array<{ name: string; value: string }>> }, baseURL: string) {
  const cookies = await context.cookies(baseURL);
  const token = cookies.find((cookie) => cookie.name === 'sb_csrf')?.value;
  return token ? { 'x-csrf-token': token } : {};
}

test.describe('Group draws flow', () => {
  test('create + join + finalize closes draw and links spin', async ({ browser, baseURL }) => {
    if (!baseURL) {
      throw new Error('baseURL is required for this test');
    }
    const adminContext = await browser.newContext({ baseURL });
    const buyerContext = await browser.newContext({ baseURL });
    const adminPage = await adminContext.newPage();
    const buyerPage = await buyerContext.newPage();

    await adminPage.goto('/api/v1/auth/mock-login?provider=google&role=ADMIN&returnTo=/');
    await buyerPage.goto('/api/v1/auth/mock-login?provider=github&role=BUYER&returnTo=/');
    const adminCsrfHeaders = await buildCsrfHeaders(adminContext, baseURL);
    const buyerCsrfHeaders = await buildCsrfHeaders(buyerContext, baseURL);

    const beforeMe = await buyerPage.request.get('/api/v1/me');
    expect(beforeMe.ok()).toBeTruthy();
    const beforeWallet = (await beforeMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };

    const createResponse = await adminPage.request.post('/api/v1/group-draws', {
      headers: adminCsrfHeaders,
      data: {
        title: 'Priority draw',
        minParticipants: 1,
        maxParticipants: 10,
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
        items: [{ productId: 'prd_1' }, { productId: 'prd_2' }],
      },
    });
    expect(createResponse.ok()).toBeTruthy();
    const created = (await createResponse.json()) as { groupDraw: { id: string } };

    const joinResponse = await buyerPage.request.post(`/api/v1/group-draws/${created.groupDraw.id}/entries`, {
      headers: { ...buyerCsrfHeaders, 'Idempotency-Key': `join_${Date.now()}` },
    });
    expect(joinResponse.ok()).toBeTruthy();

    const afterJoinMe = await buyerPage.request.get('/api/v1/me');
    const afterJoinWallet = (await afterJoinMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };
    expect(afterJoinWallet.wallet.holdBerries).toBeGreaterThan(beforeWallet.wallet.holdBerries);

    const finalizeResponse = await adminPage.request.post(`/api/v1/group-draws/${created.groupDraw.id}/finalize`, {
      headers: adminCsrfHeaders,
    });
    expect(finalizeResponse.ok()).toBeTruthy();
    const finalized = (await finalizeResponse.json()) as { groupDraw: { status: string; entries: Array<{ spinId: string | null }> } };
    expect(finalized.groupDraw.status).toBe('CLOSED');
    expect(finalized.groupDraw.entries[0]?.spinId).toBeTruthy();

    const afterFinalizeMe = await buyerPage.request.get('/api/v1/me');
    const afterFinalizeWallet = (await afterFinalizeMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };
    expect(afterFinalizeWallet.wallet.holdBerries).toBe(0);
    expect(afterFinalizeWallet.wallet.balanceBerries).toBeLessThan(beforeWallet.wallet.balanceBerries);

    await Promise.all([adminContext.close(), buyerContext.close()]);
  });

  test('underfill extend and cancel scenarios are handled', async ({ browser, baseURL }) => {
    if (!baseURL) {
      throw new Error('baseURL is required for this test');
    }
    const adminContext = await browser.newContext({ baseURL });
    const buyerContext = await browser.newContext({ baseURL });
    const adminPage = await adminContext.newPage();
    const buyerPage = await buyerContext.newPage();

    await adminPage.goto('/api/v1/auth/mock-login?provider=google&role=ADMIN&returnTo=/');
    await buyerPage.goto('/api/v1/auth/mock-login?provider=github&role=BUYER&returnTo=/');
    const adminCsrfHeaders = await buildCsrfHeaders(adminContext, baseURL);
    const buyerCsrfHeaders = await buildCsrfHeaders(buyerContext, baseURL);

    const beforeMe = await buyerPage.request.get('/api/v1/me');
    const beforeWallet = (await beforeMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };

    const extendDraw = await adminPage.request.post('/api/v1/group-draws', {
      headers: adminCsrfHeaders,
      data: {
        title: 'Underfill extend',
        minParticipants: 3,
        maxParticipants: 10,
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        items: [{ productId: 'prd_1' }, { productId: 'prd_2' }],
      },
    });
    const extendBody = (await extendDraw.json()) as { groupDraw: { id: string } };

    await buyerPage.request.post(`/api/v1/group-draws/${extendBody.groupDraw.id}/entries`, {
      headers: { ...buyerCsrfHeaders, 'Idempotency-Key': `join_extend_${Date.now()}` },
    });

    const extendFinalize = await adminPage.request.post(`/api/v1/group-draws/${extendBody.groupDraw.id}/finalize`, {
      headers: adminCsrfHeaders,
    });
    const extendResult = (await extendFinalize.json()) as { groupDraw: { status: string; scheduledAt: string | null } };
    expect(extendResult.groupDraw.status).toBe('EXTENDED');
    expect(extendResult.groupDraw.scheduledAt).not.toBeNull();
    const afterExtendMe = await buyerPage.request.get('/api/v1/me');
    const afterExtendWallet = (await afterExtendMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };

    const cancelDraw = await adminPage.request.post('/api/v1/group-draws', {
      headers: adminCsrfHeaders,
      data: {
        title: 'Underfill cancel',
        minParticipants: 3,
        maxParticipants: 10,
        underfillAction: 'CANCEL',
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        items: [{ productId: 'prd_1' }, { productId: 'prd_2' }],
      },
    });
    const cancelBody = (await cancelDraw.json()) as { groupDraw: { id: string } };

    await buyerPage.request.post(`/api/v1/group-draws/${cancelBody.groupDraw.id}/entries`, {
      headers: { ...buyerCsrfHeaders, 'Idempotency-Key': `join_cancel_${Date.now()}` },
    });

    const cancelFinalize = await adminPage.request.post(`/api/v1/group-draws/${cancelBody.groupDraw.id}/finalize`, {
      headers: adminCsrfHeaders,
    });
    const cancelResult = (await cancelFinalize.json()) as { groupDraw: { status: string } };
    expect(cancelResult.groupDraw.status).toBe('CANCELED');

    const afterCancelMe = await buyerPage.request.get('/api/v1/me');
    const afterCancelWallet = (await afterCancelMe.json()) as { wallet: { balanceBerries: number; holdBerries: number } };
    expect(afterCancelWallet.wallet.holdBerries).toBe(afterExtendWallet.wallet.holdBerries);

    await Promise.all([adminContext.close(), buyerContext.close()]);
  });
});
