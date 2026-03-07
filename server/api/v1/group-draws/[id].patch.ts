import { z } from 'zod';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { updateGroupDraw } from '~~/server/lib/m1-group-draws';
import { plainTextSchema, readValidatedBody, requireRouterParam } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN']);
  const drawId = requireRouterParam(event, 'id');
  const body = await readValidatedBody(
    event,
    z
      .object({
        title: plainTextSchema.optional(),
        minParticipants: z.number().int().positive().max(100_000).optional(),
        maxParticipants: z.number().int().positive().max(100_000).nullable().optional(),
        scheduledAt: z.string().datetime().nullable().optional(),
        status: z.enum(['OPEN', 'CLOSED', 'CANCELED', 'EXTENDED']).optional(),
        underfillAction: z.enum(['EXTEND', 'CANCEL']).optional(),
      })
      .refine((value) => Object.keys(value).length > 0, 'At least one field must be provided'),
  );
  return {
    groupDraw: await updateGroupDraw(event, drawId, body),
  };
});
