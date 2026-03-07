import { createError } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const topupId = getRouterParam(event, 'id');

  if (!topupId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing topup id' });
  }

  const topup = await repository.findTopup(topupId);
  if (!topup || topup.userId !== user.id) {
    throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
  }

  return { topup };
});
