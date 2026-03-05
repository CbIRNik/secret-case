import { createError, getHeader } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const topupId = getRouterParam(event, 'id');
  const idempotencyKey = getHeader(event, 'idempotency-key');

  if (!idempotencyKey) {
    throw createError({ statusCode: 400, statusMessage: 'Idempotency-Key header is required' });
  }

  const route = `/api/v1/wallet/topups/${topupId}/confirm`;
  const cached = await repository.getIdempotency(route, user.id, idempotencyKey);
  if (cached) {
    return cached.response;
  }

  if (!topupId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing topup id' });
  }

  const topup = await repository.findTopup(topupId);
  if (!topup || topup.userId !== user.id) {
    throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
  }

  const committed = await repository.commitTopup(topupId);
  const wallet = await repository.getWallet(user.id);

  const response = {
    topup: committed,
    wallet,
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
});
