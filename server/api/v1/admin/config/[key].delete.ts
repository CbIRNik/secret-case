import { createError, getRouterParam } from 'h3';
import { appendAuditLog, deleteAdminConfigKey } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';

export default defineEventHandler(async (event) => {
  const actor = await requireAdminRole(event);
  const key = getRouterParam(event, 'key');

  if (!key) {
    throw createError({ statusCode: 400, statusMessage: 'Missing config key' });
  }

  const deleted = await deleteAdminConfigKey(event, key);
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Config key not found' });
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: 'CONFIG_RESET',
    entity: 'APP_CONFIG',
    entityId: key,
  });

  return { ok: true };
});
