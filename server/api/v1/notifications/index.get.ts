import { getQuery } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireAnyRole(event, ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN']);
  const query = getQuery(event);
  const unreadOnly = query.unreadOnly === 'true';
  const requestedLimit = Number(query.limit ?? 20);
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(50, Math.floor(requestedLimit))) : 20;

  const [items, unreadCount] = await Promise.all([
    repository.listNotifications(user.id, {
      unreadOnly,
      limit,
    }),
    repository.getUnreadNotificationsCount(user.id),
  ]);

  return {
    items,
    unreadCount,
  };
});
