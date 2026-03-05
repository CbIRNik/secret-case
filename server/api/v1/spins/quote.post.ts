import { createError, readBody } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { quoteSpin } from '~~/server/lib/m1-spin';
import { evaluateDiscount } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';

interface QuoteBody {
  productIds: string[];
  excludedProductIds?: string[];
  promoCode?: string;
  giftCode?: string;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);
  const body = await readBody<QuoteBody>(event);

  if (!Array.isArray(body.productIds) || body.productIds.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'productIds must be non-empty array' });
  }

  const baseQuote = quoteSpin({
    productIds: body.productIds,
    excludedProductIds: body.excludedProductIds ?? [],
    commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
  });

  const discount = await evaluateDiscount({
    repository,
    userId: user.id,
    baseBerries: baseQuote.finalPriceBerries,
    promoCode: body.promoCode,
    giftCode: body.giftCode,
  });

  return quoteSpin({
    productIds: body.productIds,
    excludedProductIds: body.excludedProductIds ?? [],
    commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
    discountBerries: discount.discountBerries,
    appliedPromoCode: discount.appliedPromoCode,
    appliedGiftCode: discount.appliedGiftCode,
  });
});
