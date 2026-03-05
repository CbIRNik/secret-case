import { createError, readBody } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';

interface TopupBody {
  amountMoneyMinor: number;
  currency: string;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const config = useRuntimeConfig(event);

  const body = await readBody<TopupBody>(event);
  if (!Number.isInteger(body.amountMoneyMinor) || body.amountMoneyMinor <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'amountMoneyMinor must be positive integer' });
  }

  const limitsEnabled = config.mvp.topupLimitsEnabled === 'true';
  const minMinor = Number(config.mvp.topupMinMoneyMinor);
  const maxMinor = Number(config.mvp.topupMaxMoneyMinor);

  if (limitsEnabled && body.amountMoneyMinor < minMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be >= ${minMinor}` });
  }

  if (limitsEnabled && maxMinor > 0 && body.amountMoneyMinor > maxMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be <= ${maxMinor}` });
  }

  requireAntiFraudPass(event, {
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
        idempotencyKey,
        rate: Number(config.mvp.walletBerriesRate),
      });

      return {
        topup,
        paymentIntent: {
          id: `mock_pi_${topup.id}`,
          status: 'requires_confirmation',
        },
      };
    },
  });

  return result.response;
});
