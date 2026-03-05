import { getQuery } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const query = getQuery(event);

  const limit = Math.max(1, Math.min(100, Number(query.limit ?? 20)));
  const cursor = typeof query.cursor === 'string' ? query.cursor : null;

  const entries = await repository.listWalletEntries(user.id);
  const start = cursor ? entries.findIndex((x) => x.id === cursor) + 1 : 0;
  const items = entries.slice(start, start + limit);
  const nextCursor = items.length === limit ? items[items.length - 1]?.id : null;

  return { items, nextCursor };
});
