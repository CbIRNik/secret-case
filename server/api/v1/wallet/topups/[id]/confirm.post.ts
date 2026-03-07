import { createError } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { getPaymentProvider, mapPaymentStatusToTopupStatus } from '~~/server/lib/payments';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { withIdempotency } from '~~/server/lib/critical/idempotency';
import { notifyWalletTopupConfirmed } from '~~/server/lib/notifications';
import { requireRouterParam } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const topupId = requireRouterParam(event, 'id');

  const route = `/api/v1/wallet/topups/${topupId}/confirm`;
  const result = await withIdempotency(event, repository, {
    route,
    userId: user.id,
    run: async () => {
      const topup = await repository.findTopup(topupId);
      if (!topup || topup.userId !== user.id) {
        throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
      }

      if (topup.status === 'FAILED' || topup.status === 'CANCELED') {
        throw createError({ statusCode: 409, statusMessage: `Topup is already ${topup.status.toLowerCase()}` });
      }

      const provider = getPaymentProvider(event, topup.provider);
      if (provider.confirmPayment) {
        const providerPaymentStatus = await provider.confirmPayment(topup.providerPaymentId ?? topup.id);
        const nextTopupStatus = mapPaymentStatusToTopupStatus(providerPaymentStatus);

        if (nextTopupStatus === 'FAILED' || nextTopupStatus === 'CANCELED') {
          const updatedTopup = await repository.updateTopupStatus(topup.id, nextTopupStatus);
          const wallet = await repository.getWallet(user.id);
          return {
            topup: updatedTopup,
            wallet,
          };
        }

        if (nextTopupStatus === 'PENDING') {
          const updatedTopup = await repository.updateTopupStatus(topup.id, 'PENDING');
          const wallet = await repository.getWallet(user.id);
          return {
            topup: updatedTopup,
            wallet,
          };
        }
      }

      const committed = await repository.commitTopup(topupId);
      const wallet = await repository.getWallet(user.id);
      await notifyWalletTopupConfirmed(event, {
        userId: user.id,
        topupId: committed.id,
        berriesCredited: committed.berriesCredited,
        amountMoneyMinor: committed.amountMoneyMinor,
        currency: committed.currency,
      });

      return {
        topup: committed,
        wallet,
      };
    },
  });

  return result.response;
});
