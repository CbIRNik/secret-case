import { getQuery } from 'h3';
import { listGroupDraws } from '~~/server/lib/m1-group-draws';

export default defineEventHandler(async (event) => {
  const query = getQuery(event) as { status?: string; limit?: string };
  const limit = query.limit ? Number(query.limit) : undefined;
  const draws = await listGroupDraws(event, {
    status: query.status,
    limit: Number.isFinite(limit) ? limit : undefined,
  });
  return { items: draws };
});
