import { getQuery } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireAnyRole(event, ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN']);
  const query = getQuery(event);
  const unreadOnly = query.unreadOnly === 'true';
  const requestedPage = Number(query.page ?? 1);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;

  const requestedPageSize = Number(query.pageSize ?? query.limit ?? 20);
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.max(1, Math.min(50, Math.floor(requestedPageSize)))
    : 20;
  const offset = (page - 1) * pageSize;

  const [items, unreadCount, total] = await Promise.all([
    repository.listNotifications(user.id, {
      unreadOnly,
      limit: pageSize,
      offset,
    }),
    repository.getUnreadNotificationsCount(user.id),
    repository.getNotificationsCount(user.id, { unreadOnly }),
  ]);

  return {
    items,
    unreadCount,
    total,
    page,
    pageSize,
  };
});
