import { describe, expect, it } from 'vitest';
import { evaluateDiscount } from '../../server/lib/m1-discounts';

describe('m1-discounts', () => {
  it('normalizes codes and applies promo + gift discounts', async () => {
    const repository: any = {
      findPromoByCode: async (code: string) => code === 'PROMO10'
        ? { code, type: 'PERCENT', value: 10, active: true }
        : null,
      findGiftByCode: async (code: string) => code === 'GIFT100'
        ? { code, discountBerries: 100, active: true, expiresAt: null, maxUses: 0, usesCount: 0 }
        : null,
      hasGiftRedemption: async () => false,
    };

    const result = await evaluateDiscount({
      repository,
      userId: 'user-1',
      baseBerries: 500,
      promoCode: ' promo10 ',
      giftCode: 'gift100',
    });

    expect(result.discountBerries).toBe(150);
    expect(result.finalBerries).toBe(350);
    expect(result.appliedPromoCode).toBe('PROMO10');
    expect(result.appliedGiftCode).toBe('GIFT100');
  });

  it('throws for missing promo code', async () => {
    const repository: any = {
      findPromoByCode: async () => null,
      findGiftByCode: async () => null,
      hasGiftRedemption: async () => false,
    };

    await expect(evaluateDiscount({
      repository,
      userId: 'user-1',
      baseBerries: 500,
      promoCode: 'NOT_FOUND',
    })).rejects.toMatchObject({ statusCode: 422 });
  });
});
