import { requireUser } from '~~/server/lib/m1-auth';
import { getUserSpinHistory } from '~~/server/lib/m1-spin';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const query = getQuery(event);
  const rawPage = Number(query.page ?? 1);
  const rawPageSize = Number(query.pageSize ?? 20);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = Number.isFinite(rawPageSize) && rawPageSize > 0 ? Math.min(Math.floor(rawPageSize), 100) : 20;
  const offset = (page - 1) * pageSize;
  const allItems = await getUserSpinHistory(repository, user.id);
  const items = allItems.slice(offset, offset + pageSize);

  return {
    items,
    meta: {
      page,
      pageSize,
      total: allItems.length,
      hasMore: offset + items.length < allItems.length,
    },
  };
});
