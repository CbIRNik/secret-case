import { createError } from 'h3';
import { z } from 'zod';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import type { PaymentIntent } from '~~/server/lib/payments';
import { getPaymentProvider, mapPaymentStatusToTopupStatus } from '~~/server/lib/payments';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';
import { trackAbEvent } from '~~/server/lib/ab/tracking';
import { incrementTopupsTotal } from '~~/server/lib/observability/metrics';
import { readValidatedBody } from '~~/server/lib/validation';
import { commitTopupWithPushNotification } from '~~/server/lib/payments/topup-success';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);
  const paymentProvider = getPaymentProvider(event);

  const body = await readValidatedBody(
    event,
    z.object({
      amountMoneyMinor: z.number().int().positive().max(1_000_000_000),
      currency: z.string().trim().toUpperCase().default('RUB'),
    }),
  );

  const limitsEnabled = config.mvp.topupLimitsEnabled === 'true';
  const minMinor = Number(config.mvp.topupMinMoneyMinor);
  const maxMinor = Number(config.mvp.topupMaxMoneyMinor);

  if (limitsEnabled && body.amountMoneyMinor < minMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be >= ${minMinor}` });
  }

  if (limitsEnabled && maxMinor > 0 && body.amountMoneyMinor > maxMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be <= ${maxMinor}` });
  }

  if (limitsEnabled) {
    const dayLimitMinor = Number(config.mvp.topupDailyLimitMoneyMinor);
    const monthLimitMinor = Number(config.mvp.topupMonthlyLimitMoneyMinor);
    const now = new Date();
    const nowIso = now.toISOString();
    const dayStartIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    ).toISOString();
    const monthStartIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    ).toISOString();
    const countedStatuses = ['CREATED', 'PENDING', 'SUCCEEDED'] as const;

    if (dayLimitMinor > 0) {
      const dayTotal = await repository.sumUserTopupsAmountMoneyMinor(user.id, {
        createdAfter: dayStartIso,
        createdBefore: nowIso,
        statuses: [...countedStatuses],
      });
      if (dayTotal + body.amountMoneyMinor > dayLimitMinor) {
        throw createError({ statusCode: 422, statusMessage: `Daily topup limit exceeded (${dayLimitMinor})` });
      }
    }

    if (monthLimitMinor > 0) {
      const monthTotal = await repository.sumUserTopupsAmountMoneyMinor(user.id, {
        createdAfter: monthStartIso,
        createdBefore: nowIso,
        statuses: [...countedStatuses],
      });
      if (monthTotal + body.amountMoneyMinor > monthLimitMinor) {
        throw createError({ statusCode: 422, statusMessage: `Monthly topup limit exceeded (${monthLimitMinor})` });
      }
    }
  }

  await requireAntiFraudPass(event, {
    action: 'WALLET_TOPUP',
    userId: user.id,
    topupAmountMinor: body.amountMoneyMinor,
  });

  const result = await withIdempotency(event, repository, {
    route: '/api/v1/wallet/topups',
    userId: user.id,
    run: async ({ idempotencyKey }) => {
      const topup = await repository.createTopup({
        userId: user.id,
        amountMoneyMinor: body.amountMoneyMinor,
        currency: body.currency ?? 'RUB',
        provider: paymentProvider.name,
        idempotencyKey,
        rate: Number(config.mvp.walletBerriesRate),
      });

      let paymentIntent: PaymentIntent;
      try {
        paymentIntent = await paymentProvider.createPayment({
          topupId: topup.id,
          amountMoneyMinor: topup.amountMoneyMinor,
          currency: topup.currency,
          metadata: { userId: user.id },
        });
      } catch (error) {
        await repository.updateTopupStatus(topup.id, 'FAILED');
        throw error;
      }

      const topupWithPayment = await repository.setTopupPaymentContext(topup.id, {
        provider: paymentIntent.provider,
        providerPaymentId: paymentIntent.id,
        status: paymentIntent.status === 'succeeded' ? 'PENDING' : mapPaymentStatusToTopupStatus(paymentIntent.status),
      });
      const finalTopup = paymentIntent.status === 'succeeded'
        ? await commitTopupWithPushNotification(event, repository, topup.id)
        : topupWithPayment;

      await trackAbEvent(event, {
        eventTypeKey: 'wallet_topup',
        userId: user.id,
        props: {
          topupId: finalTopup.id,
          amountMoneyMinor: finalTopup.amountMoneyMinor,
          currency: finalTopup.currency,
        },
      });

      return {
        topup: finalTopup,
        paymentIntent,
      };
    },
  });

  if (!result.cached) {
    incrementTopupsTotal();
  }

  return result.response;
});
