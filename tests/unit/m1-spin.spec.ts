import { describe, expect, it } from 'vitest';
import { quoteSpin, executeSpin, SpinConflictError } from '../../backend/lib/m1-spin';
import type { PersistenceRepository } from '../../backend/lib/persistence/contract';
import { createPersistenceRepositoryMock } from './helpers/persistence-repository';

type PushSpinInput = Parameters<PersistenceRepository['pushSpin']>[0];
type PushWalletEntryInput = Parameters<PersistenceRepository['pushWalletEntry']>[1];

describe('m1-spin', () => {
  it('builds quote with deterministic final price and token', () => {
    const quote = quoteSpin({
      productIds: ['prd_2', 'prd_1'],
      rublesPerBerry: 10,
      commissionBerries: 2,
      discountBerries: 1,
    });

    expect(quote.avgPriceMinor).toBe(600);
    expect(quote.finalPriceBerries).toBeCloseTo(1.6, 2);
    expect(quote.quoteToken).toBe('prd_1:500:ACTIVE|prd_2:700:ACTIVE');
  });

  it('keeps duplicate products in quote composition', () => {
    const quote = quoteSpin({
      productIds: ['prd_1', 'prd_1', 'prd_2'],
      rublesPerBerry: 10,
      commissionBerries: 2,
    });

    expect(quote.items).toHaveLength(3);
    expect(quote.oddsN).toBe(3);
    expect(quote.quoteToken).toBe('prd_1:500:ACTIVE|prd_1:500:ACTIVE|prd_2:700:ACTIVE');
  });

  it('throws product removed conflict for unknown items', () => {
    expect(() => quoteSpin({
      productIds: ['missing-id'],
      rublesPerBerry: 10,
      commissionBerries: 1,
    })).toThrowError(SpinConflictError);
  });

  it('converts rubles to berries in the same direction as the UI rate hint', () => {
    const quote = quoteSpin({
      productIds: ['prd_2', 'prd_4'],
      rublesPerBerry: 10,
      commissionBerries: 15,
    });

    expect(quote.avgPriceMinor).toBe(800);
    expect(quote.finalPriceBerries).toBeCloseTo(15.8, 2);
  });

  it('executes spin and writes wallet debit', async () => {
    let pushedSpinInput: PushSpinInput | null = null;
    let pushedWalletEntryInput: PushWalletEntryInput | null = null;
    const repository = createPersistenceRepositoryMock({
      getWallet: async () => ({ balanceBerries: 999 }),
      pushWalletEntry: async (_userId, input) => {
        pushedWalletEntryInput = input;
        return input;
      },
      pushSpin: async (input) => {
        pushedSpinInput = input;
        return {
          id: 'spin_1',
          userId: 'u1',
          status: 'COMMITTED',
          oddsN: 2,
          finalPriceBerries: 8,
          winningItem: { id: 'prd_1', title: 'Наушники Blaze', priceMinor: 500, currency: 'RUB' },
          createdAt: new Date().toISOString(),
        };
      },
    });

    const result = await executeSpin({
      repository,
      userId: 'u1',
      productIds: ['prd_1', 'prd_2'],
      rublesPerBerry: 10,
      commissionBerries: 2,
      idempotencyKey: 'idem-1',
    });

    expect(result.status).toBe('COMMITTED');
    expect(result.winningItem.id).toBeDefined();
    expect(pushedWalletEntryInput?.amountBerries).toBeCloseTo(2.6, 2);

    const winnerEntries = pushedSpinInput?.items.filter((item: { isWinner: boolean }) => item.isWinner) ?? [];
    expect(winnerEntries).toHaveLength(1);
    expect(pushedSpinInput?.items[0]).toEqual(
      expect.objectContaining({
        sellerId: "seed",
        source: "LOCAL",
        status: "ACTIVE",
        version: 1,
      }),
    );
  });

  it('marks only one winner when duplicate products exist', async () => {
    let pushedSpinInput: PushSpinInput | null = null;
    const repository = createPersistenceRepositoryMock({
      getWallet: async () => ({ balanceBerries: 999 }),
      pushWalletEntry: async (_userId, input) => input,
      pushSpin: async (input) => {
        pushedSpinInput = input;
        return {
          id: 'spin_1',
          userId: 'u1',
          status: 'COMMITTED',
          oddsN: 3,
          finalPriceBerries: 7,
          winningItem: { id: 'prd_1', title: 'Наушники Blaze', priceMinor: 500, currency: 'RUB' },
          createdAt: new Date().toISOString(),
        };
      },
    });

    await executeSpin({
      repository,
      userId: 'u1',
      productIds: ['prd_1', 'prd_1', 'prd_2'],
      rublesPerBerry: 10,
      commissionBerries: 2,
      idempotencyKey: 'idem-duplicates',
    });

    const winnerEntries = pushedSpinInput?.items.filter((item: { isWinner: boolean }) => item.isWinner) ?? [];
    expect(winnerEntries).toHaveLength(1);
  });
});
