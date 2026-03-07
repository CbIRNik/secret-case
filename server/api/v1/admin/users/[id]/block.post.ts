import { createError, getRouterParam } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN']);

  const userId = getRouterParam(event, 'id');
  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User id is required' });
  }

  const repository = getPersistenceRepository(event);
  const updated = await repository.blockUser(userId);
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'User not found' });
  }

  return {
    user: updated,
  };
});
