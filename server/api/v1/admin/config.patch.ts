import { z } from 'zod';
import { appendAuditLog, setAdminConfig } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const actor = await requireAdminRole(event);
  const body = await readValidatedBody(
    event,
    z.object({
      patch: z.record(z.string(), z.unknown()).refine((value) => Object.keys(value).length > 0, 'patch object is required'),
    }),
  );

  const config = await setAdminConfig(event, body.patch);

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: 'CONFIG_UPDATED',
    entity: 'APP_CONFIG',
    entityId: 'runtime',
    details: {
      patch: body.patch,
    },
  });

  return { config };
});
