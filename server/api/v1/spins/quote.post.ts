import { setResponseStatus } from 'h3';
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
  promoCode: promoCodeSchema.optional(),
  giftCode: promoCodeSchema.optional(),
});

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);
  const body = await readValidatedBody(event, quoteBodySchema);

  try {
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
