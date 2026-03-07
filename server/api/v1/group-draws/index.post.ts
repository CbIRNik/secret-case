import { z } from 'zod';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { createGroupDraw } from '~~/server/lib/m1-group-draws';
import { idSchema, plainTextSchema, readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const user = await requireAnyRole(event, ['ADMIN']);
  const body = await readValidatedBody(
    event,
    z.object({
      title: plainTextSchema,
      minParticipants: z.number().int().positive().max(100_000),
      maxParticipants: z.number().int().positive().max(100_000).nullable().optional(),
      scheduledAt: z.string().datetime().nullable().optional(),
      underfillAction: z.enum(['EXTEND', 'CANCEL']).nullable().optional(),
      items: z.array(z.object({ productId: idSchema })).min(1).max(1_000),
    }),
  );

  const draw = await createGroupDraw(event, {
    title: body.title,
    minParticipants: body.minParticipants,
    maxParticipants: body.maxParticipants ?? null,
    scheduledAt: body.scheduledAt ?? null,
    underfillAction: body.underfillAction ?? null,
    items: body.items,
    createdById: user.id,
  });

  return { groupDraw: draw };
});
