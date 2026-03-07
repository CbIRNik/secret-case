import { createError } from 'h3';
import { z } from 'zod';
import { appendAuditLog, updateExperimentStatus } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { readValidatedBody, requireRouterParam } from '~~/server/lib/validation';

const ACTION_TO_STATUS = {
  start: 'RUNNING',
  pause: 'PAUSED',
  resume: 'RUNNING',
  close: 'CLOSED',
} as const;

export default defineEventHandler(async (event) => {
  const actor = await requireAdminRole(event);
  const id = requireRouterParam(event, 'id');
  const body = await readValidatedBody(event, z.object({ action: z.enum(['start', 'pause', 'resume', 'close']) }));
  const action = body.action;

  const experiment = await updateExperimentStatus(event, id, ACTION_TO_STATUS[action]);
  if (!experiment) {
    throw createError({ statusCode: 404, statusMessage: 'Experiment not found' });
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: `EXPERIMENT_${action.toUpperCase()}`,
    entity: 'EXPERIMENT',
    entityId: id,
    details: {
      status: experiment.status,
    },
  });

  return { experiment };
});
