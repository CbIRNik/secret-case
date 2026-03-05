import { createError, readBody, setResponseStatus } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { executeSpin, quoteSpin, SpinConflictError } from '~~/server/lib/m1-spin';
import { consumeDiscounts, evaluateDiscount } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';

interface SpinBody {
  productIds: string[];
  excludedProductIds?: string[];
  promoCode?: string;
  giftCode?: string;
  quoteToken?: string;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);

  const body = await readBody<SpinBody>(event);
  if (!Array.isArray(body.productIds) || body.productIds.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'productIds must be non-empty array' });
  }

  requireAntiFraudPass(event, {
    action: 'SPIN_EXECUTE',
    userId: user.id,
    spinItemsCount: body.productIds.length,
  });

  const result = await withIdempotency(event, repository, {
    route: '/api/v1/spins',
    userId: user.id,
    run: async ({ idempotencyKey }) => {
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

        const spin = await executeSpin({
          repository,
          userId: user.id,
          productIds: body.productIds,
          excludedProductIds: body.excludedProductIds ?? [],
          commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
          discountBerries: discount.discountBerries,
          idempotencyKey,
          quoteToken: body.quoteToken,
        });

        await consumeDiscounts({
          repository,
          userId: user.id,
          promoCode: body.promoCode,
          giftCode: body.giftCode,
        });

        return {
          spin,
          discount,
          animation: {
            status: 'done',
            durationMs: 800,
          },
        };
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
    },
  });

  return result.response;
});
