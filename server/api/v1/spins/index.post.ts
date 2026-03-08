import { createError, setResponseStatus } from 'h3';
import { z } from 'zod';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { executeSpin, quoteSpin, SpinConflictError } from '~~/server/lib/m1-spin';
import { consumeDiscounts, evaluateDiscount } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';
import { trackAbEvent } from '~~/server/lib/ab/tracking';
import { writeAuditLog } from '~~/server/lib/audit';
import { incrementSpinsTotal } from '~~/server/lib/observability/metrics';
import { notifySpinResult } from '~~/server/lib/notifications';
import { promoCodeSchema, readValidatedBody } from '~~/server/lib/validation';

const spinBodySchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(128)).min(1).max(100),
  excludedProductIds: z.array(z.string().trim().min(1).max(128)).max(100).optional(),
  code: promoCodeSchema.optional(),
  promoCode: promoCodeSchema.optional(),
  giftCode: promoCodeSchema.optional(),
  quoteToken: z.string().trim().min(1).max(10_000).optional(),
});

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);

  const body = await readValidatedBody(event, spinBodySchema);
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

  await requireAntiFraudPass(event, {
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

        const spin = await executeSpin({
          repository,
          userId: user.id,
          productIds: body.productIds,
          excludedProductIds: body.excludedProductIds ?? [],
          berriesPerRuble: Number(config.mvp.walletBerriesRate),
          commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
          discountBerries: discount.discountBerries,
          appliedPromoCode: discount.appliedPromoCode,
          appliedGiftCode: discount.appliedGiftCode,
          idempotencyKey,
          quoteToken: body.quoteToken,
        });

        await consumeDiscounts({
          repository,
          userId: user.id,
          promoCode: resolvedPromoCode,
          giftCode: resolvedGiftCode,
        });

        await notifySpinResult(event, {
          userId: user.id,
          spinId: spin.id,
          winningTitle: spin.winningItem.title,
          finalPriceBerries: spin.finalPriceBerries,
        });

        await trackAbEvent(event, {
          eventTypeKey: 'spin_completed',
          userId: user.id,
          props: {
            spinId: spin.id,
            finalPriceBerries: spin.finalPriceBerries,
            oddsN: spin.oddsN,
          },
        });

        if (discount.appliedPromoCode) {
          await trackAbEvent(event, {
            eventTypeKey: 'promo_applied',
            userId: user.id,
            props: {
              code: discount.appliedPromoCode,
              discountBerries: discount.discountBerries,
            },
          });
        }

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

  if (!result.cached && 'spin' in (result.response as Record<string, unknown>)) {
    const response = result.response as {
      spin: { id: string; finalPriceBerries: number };
    };

    incrementSpinsTotal();
    await writeAuditLog(event, {
      userId: user.id,
      action: 'SPIN_EXECUTE',
      entityType: 'SPIN',
      entityId: response.spin.id,
      diff: {
        productIds: body.productIds,
        finalPriceBerries: response.spin.finalPriceBerries,
      },
    });
  }

  return result.response;
});
