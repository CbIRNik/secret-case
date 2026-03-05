import { createError, getHeader, readBody, setResponseStatus } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { executeSpin, quoteSpin, SpinConflictError } from '~~/server/lib/m1-spin';
import { consumeDiscounts, evaluateDiscount } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';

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
  const idempotencyKey = getHeader(event, 'idempotency-key');

  if (!idempotencyKey) {
    throw createError({ statusCode: 400, statusMessage: 'Idempotency-Key header is required' });
  }

  const route = '/api/v1/spins';
  const cached = await repository.getIdempotency(route, user.id, idempotencyKey);
  if (cached) {
    return cached.response;
  }

  const body = await readBody<SpinBody>(event);
  if (!Array.isArray(body.productIds) || body.productIds.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'productIds must be non-empty array' });
  }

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

    const response = {
      spin,
      discount,
      animation: {
        status: 'done',
        durationMs: 800,
      },
    };

    await repository.saveIdempotency({
      key: idempotencyKey,
      route,
      userId: user.id,
      statusCode: 200,
      response,
      createdAt: new Date().toISOString(),
    });

    return response;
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
