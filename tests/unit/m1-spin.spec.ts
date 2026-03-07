import { describe, expect, it } from 'vitest';
import { quoteSpin, executeSpin, SpinConflictError } from '../../server/lib/m1-spin';

describe('m1-spin', () => {
  it('builds quote with deterministic final price and token', () => {
    const quote = quoteSpin({
      productIds: ['prd_2', 'prd_1'],
      commissionBerries: 2,
      discountBerries: 1,
    });

    expect(quote.avgPriceMinor).toBe(600);
    expect(quote.finalPriceBerries).toBe(7);
    expect(quote.quoteToken).toBe('prd_1:500:ACTIVE|prd_2:700:ACTIVE');
  });

  it('throws product removed conflict for unknown items', () => {
    expect(() => quoteSpin({
      productIds: ['missing-id'],
      commissionBerries: 1,
    })).toThrowError(SpinConflictError);
  });

  it('executes spin and writes wallet debit', async () => {
    const repository: any = {
      getWallet: async () => ({ balanceBerries: 999 }),
      pushWalletEntry: async (_userId: string, input: any) => input,
      pushSpin: async (_input: any) => ({
        id: 'spin_1',
        status: 'COMMITTED',
        oddsN: 2,
        finalPriceBerries: 8,
        winningItem: { id: 'prd_1', title: 'Наушники Blaze', priceMinor: 500, currency: 'RUB' },
        createdAt: new Date().toISOString(),
      }),
    };

    const result = await executeSpin({
      repository,
      userId: 'u1',
      productIds: ['prd_1', 'prd_2'],
      commissionBerries: 2,
      idempotencyKey: 'idem-1',
    });

    expect(result.status).toBe('COMMITTED');
    expect(result.winningItem.id).toBeDefined();
  });
});
