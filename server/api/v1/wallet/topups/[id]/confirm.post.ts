import { createError } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { withIdempotency } from '~~/server/lib/critical/idempotency';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const topupId = getRouterParam(event, 'id');

  if (!topupId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing topup id' });
  }

  const route = `/api/v1/wallet/topups/${topupId}/confirm`;
  const result = await withIdempotency(event, repository, {
    route,
    userId: user.id,
    run: async () => {
      const topup = await repository.findTopup(topupId);
      if (!topup || topup.userId !== user.id) {
        throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
      }

      const committed = await repository.commitTopup(topupId);
      const wallet = await repository.getWallet(user.id);

      return {
        topup: committed,
        wallet,
      };
    },
  });

  return result.response;
});
