import { createError, getRouterParam } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireAnyRole(event, ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN']);
  const id = getRouterParam(event, 'id');
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Notification id is required' });
  }

  const item = await repository.markNotificationAsRead(user.id, id);
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: 'Notification not found' });
  }

  return {
    item,
  };
});
