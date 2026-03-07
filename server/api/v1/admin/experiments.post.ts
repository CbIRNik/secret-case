import { createError } from 'h3';
import { z } from 'zod';
import { appendAuditLog, createExperiment } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { plainTextSchema, readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const actor = await requireAdminRole(event);
  const body = await readValidatedBody(
    event,
    z.object({
      key: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9:_-]+$/),
      name: plainTextSchema,
      description: z.string().trim().max(1_000).optional(),
      flagKey: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9:_-]+$/),
      trafficBp: z.number().int().min(1).max(10_000).optional(),
      variants: z.array(
        z.object({
          name: plainTextSchema,
          value: z.union([z.string(), z.number(), z.boolean()]),
          weightBp: z.number().int().min(1).max(10_000),
          isControl: z.boolean(),
        }),
      ).min(2).max(10),
    }),
  );

  const weights = body.variants.reduce((acc, variant) => acc + variant.weightBp, 0);
  if (weights !== 10000) {
    throw createError({ statusCode: 422, statusMessage: 'variants total weight must equal 10000' });
  }

  const experiment = await createExperiment(event, {
    key: body.key,
    name: body.name,
    description: body.description,
    flagKey: body.flagKey,
    trafficBp: Number.isFinite(body.trafficBp) ? Number(body.trafficBp) : 10000,
    variants: body.variants,
  });

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: 'EXPERIMENT_CREATED',
    entity: 'EXPERIMENT',
    entityId: experiment.id,
    details: {
      key: experiment.key,
      flagKey: experiment.flagKey,
      trafficBp: experiment.trafficBp,
    },
  });

  return { experiment };
});
