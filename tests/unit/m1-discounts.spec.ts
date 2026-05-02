import { describe, expect, it } from 'vitest';
import { evaluateDiscount } from '../../backend/lib/m1-discounts';
import { createPersistenceRepositoryMock } from './helpers/persistence-repository';

describe('m1-discounts', () => {
  it('normalizes codes and applies promo + gift discounts with 2-decimal precision', async () => {
    const repository = createPersistenceRepositoryMock({
      findPromoByCode: async (code: string) => code === 'PROMO10'
        ? { code, type: 'PERCENT', value: 10, active: true }
        : null,
      findGiftByCode: async (code: string) => code === 'GIFT100'
        ? { code, discountBerries: 1.25, active: true, expiresAt: null, maxUses: 0, usesCount: 0 }
        : null,
      hasGiftRedemption: async () => false,
    });

    const result = await evaluateDiscount({
      repository,
      userId: 'user-1',
      baseBerries: 15.57,
      promoCode: ' promo10 ',
      giftCode: 'gift100',
    });

    expect(result.discountBerries).toBeCloseTo(2.8, 2);
    expect(result.finalBerries).toBeCloseTo(12.77, 2);
    expect(result.appliedPromoCode).toBe('PROMO10');
    expect(result.appliedGiftCode).toBe('GIFT100');
  });

  it('throws for missing promo code', async () => {
    const repository = createPersistenceRepositoryMock({
      findPromoByCode: async () => null,
      findGiftByCode: async () => null,
      hasGiftRedemption: async () => false,
    });

    await expect(evaluateDiscount({
      repository,
      userId: 'user-1',
      baseBerries: 500,
      promoCode: 'NOT_FOUND',
    })).rejects.toMatchObject({ statusCode: 422 });
  });
});
