import { z } from 'zod';
import { normalizeBerries } from '~~/server/lib/berries';
import { createGiftCode } from '~~/server/lib/m1-discounts';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireSellerRole(event);
  const body = await readValidatedBody(
    event,
    z.object({
      maxUses: z.number().int().positive().max(100_000),
      discountBerries: z.number().positive().max(1_000_000_000),
      ttlHours: z.number().int().positive().max(24 * 365).optional(),
    }),
  );

  return createGiftCode({
    repository,
    issuerId: user.id,
    maxUses: body.maxUses,
    discountBerries: normalizeBerries(body.discountBerries),
    ttlHours: body.ttlHours,
  });
});
