import { getQuery } from 'h3';
import { listExperiments } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);

  const query = getQuery(event);
  const status = String(query.status ?? '').trim().toUpperCase();
  const search = String(query.search ?? '').trim().toLowerCase();

  const items = (await listExperiments(event))
    .filter((exp) => (status ? exp.status === status : true))
    .filter((exp) =>
      search
        ? `${exp.key} ${exp.name} ${exp.flagKey} ${exp.description ?? ''}`.toLowerCase().includes(search)
        : true,
    )
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return { items, total: items.length };
});
