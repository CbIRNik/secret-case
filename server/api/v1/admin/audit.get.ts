import { getQuery } from 'h3';
import { listAuditLogs } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);
  const query = getQuery(event);
  const action = String(query.action ?? '').trim().toUpperCase();
  const entity = String(query.entity ?? '').trim().toUpperCase();
  const search = String(query.search ?? '').trim().toLowerCase();

  const items = (await listAuditLogs(event)).filter((entry) => {
    if (action && entry.action !== action) {
      return false;
    }

    if (entity && entry.entity !== entity) {
      return false;
    }

    if (search) {
      const bag = `${entry.actorUserId} ${entry.entityId} ${JSON.stringify(entry.details ?? {})}`.toLowerCase();
      return bag.includes(search);
    }

    return true;
  });

  return { items, total: items.length };
});
