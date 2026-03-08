import { createError, setResponseStatus } from 'h3';
import { z } from 'zod';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { quoteSpin } from '~~/server/lib/m1-spin';
import { evaluateDiscount } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { SpinConflictError } from '~~/server/lib/m1-spin';
import { promoCodeSchema, readValidatedBody } from '~~/server/lib/validation';

const quoteBodySchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(128)).min(1).max(100),
  excludedProductIds: z.array(z.string().trim().min(1).max(128)).max(100).optional(),
  code: promoCodeSchema.optional(),
  promoCode: promoCodeSchema.optional(),
  giftCode: promoCodeSchema.optional(),
});

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);
  const body = await readValidatedBody(event, quoteBodySchema);
  let resolvedPromoCode = body.promoCode;
  let resolvedGiftCode = body.giftCode;

  if (body.code && !resolvedPromoCode && !resolvedGiftCode) {
    const [promo, gift] = await Promise.all([
      repository.findPromoByCode(body.code),
      repository.findGiftByCode(body.code),
    ]);
    if (promo) {
      resolvedPromoCode = promo.code;
    } else if (gift) {
      resolvedGiftCode = gift.code;
    } else {
      throw createError({ statusCode: 422, statusMessage: 'Code not found' });
    }
  }

  try {
    const baseQuote = quoteSpin({
      productIds: body.productIds,
      excludedProductIds: body.excludedProductIds ?? [],
      berriesPerRuble: Number(config.mvp.walletBerriesRate),
      commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
    });

    const discount = await evaluateDiscount({
      repository,
      userId: user.id,
      baseBerries: baseQuote.finalPriceBerries,
      promoCode: resolvedPromoCode,
      giftCode: resolvedGiftCode,
    });

    return quoteSpin({
      productIds: body.productIds,
      excludedProductIds: body.excludedProductIds ?? [],
      berriesPerRuble: Number(config.mvp.walletBerriesRate),
      commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
      discountBerries: discount.discountBerries,
      appliedPromoCode: discount.appliedPromoCode,
      appliedGiftCode: discount.appliedGiftCode,
    });
  } catch (error) {
    if (error instanceof SpinConflictError) {
      setResponseStatus(event, 409);
      return {
        conflict: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      };
    }
    throw error;
  }
});
