import { beforeEach, describe, expect, it } from 'vitest';
import {
  createTopup,
  createUser,
  findTopup,
  setTopupPaymentContext,
  sumUserTopupsAmountMoneyMinor,
  updateTopupStatus,
} from '../../backend/lib/m1-store';
import { reconcileStaleTopups } from '../../backend/lib/payments/reconciliation';

function setRuntimeConfig(config: Record<string, unknown>) {
  (globalThis as unknown as { useRuntimeConfig: () => Record<string, unknown> }).useRuntimeConfig = () => config;
}

describe('m1 topups', () => {
  beforeEach(() => {
    setRuntimeConfig({
      mvp: {
        persistenceDriver: 'memory',
        topupReconciliationStaleMinutes: '30',
        topupReconciliationBatchSize: '100',
      },
    });
  });

  it('sums user topups in period with status filter', () => {
    const user = createUser({
      email: `sum-${Date.now()}@example.com`,
      name: 'Sum User',
      roles: ['BUYER'],
      startBonus: 0,
    });

    const topupA = createTopup({
      userId: user.id,
      amountMoneyMinor: 1_000,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: `sum-a-${Date.now()}`,
      rate: 10,
    });
    setTopupPaymentContext({ topupId: topupA.id, provider: 'mock', providerPaymentId: `pi-${topupA.id}` });

    const topupB = createTopup({
      userId: user.id,
      amountMoneyMinor: 2_000,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: `sum-b-${Date.now()}`,
      rate: 10,
    });
    updateTopupStatus(topupB.id, 'SUCCEEDED');

    const totalPendingAndSucceeded = sumUserTopupsAmountMoneyMinor(user.id, {
      createdAfter: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      createdBefore: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      statuses: ['PENDING', 'SUCCEEDED'],
    });

    const onlySucceeded = sumUserTopupsAmountMoneyMinor(user.id, {
      createdAfter: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      statuses: ['SUCCEEDED'],
    });

    expect(totalPendingAndSucceeded).toBe(3_000);
    expect(onlySucceeded).toBe(2_000);
  });

  it('calculates credited berries using configured topup rate', () => {
    const user = createUser({
      email: `rate-${Date.now()}@example.com`,
      name: 'Rate User',
      roles: ['BUYER'],
      startBonus: 0,
    });

    const topup = createTopup({
      userId: user.id,
      amountMoneyMinor: 1_500,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: `rate-${Date.now()}`,
      rate: 10,
    });

    expect(topup.rate).toBe(10);
    expect(topup.berriesCredited).toBeCloseTo(1.5, 2);
  });

  it('reuses the same topup for repeated user idempotency keys', () => {
    const user = createUser({
      email: `idem-${Date.now()}@example.com`,
      name: 'Idempotent User',
      roles: ['BUYER'],
      startBonus: 0,
    });

    const idempotencyKey = `repeatable-topup-${Date.now()}`;
    const first = createTopup({
      userId: user.id,
      amountMoneyMinor: 1_500,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey,
      rate: 10,
    });

    const second = createTopup({
      userId: user.id,
      amountMoneyMinor: 1_500,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey,
      rate: 10,
    });

    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
  });

  it('allows different users to reuse the same topup idempotency key', () => {
    const sharedIdempotencyKey = `shared-topup-${Date.now()}`;
    const firstUser = createUser({
      email: `shared-a-${Date.now()}@example.com`,
      name: 'Shared A',
      roles: ['BUYER'],
      startBonus: 0,
    });
    const secondUser = createUser({
      email: `shared-b-${Date.now()}@example.com`,
      name: 'Shared B',
      roles: ['BUYER'],
      startBonus: 0,
    });

    const first = createTopup({
      userId: firstUser.id,
      amountMoneyMinor: 1_000,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: sharedIdempotencyKey,
      rate: 10,
    });
    const second = createTopup({
      userId: secondUser.id,
      amountMoneyMinor: 2_000,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: sharedIdempotencyKey,
      rate: 10,
    });

    expect(second.id).not.toBe(first.id);
    expect(second.userId).toBe(secondUser.id);
  });

  it('reconciles stale topups and marks them failed', async () => {
    const user = createUser({
      email: `reconcile-${Date.now()}@example.com`,
      name: 'Reconcile User',
      roles: ['BUYER'],
      startBonus: 0,
    });

    const staleTopup = createTopup({
      userId: user.id,
      amountMoneyMinor: 1_500,
      currency: 'RUB',
      provider: 'mock',
      idempotencyKey: `rec-a-${Date.now()}`,
      rate: 10,
    });
    setTopupPaymentContext({ topupId: staleTopup.id, provider: 'mock', providerPaymentId: `pi-${staleTopup.id}` });

    const oldCreatedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const stale = findTopup(staleTopup.id);
    if (!stale) {
      throw new Error('Expected topup to exist');
    }
    stale.createdAt = oldCreatedAt;

    const result = await reconcileStaleTopups();
    const updated = findTopup(staleTopup.id);

    expect(result.processed).toBeGreaterThanOrEqual(1);
    expect(result.failedTopupIds).toContain(staleTopup.id);
    expect(updated?.status).toBe('FAILED');
  });
});
