import { createError, readBody } from 'h3';
import { createGiftCode } from '~~/server/lib/m1-discounts';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

interface Body {
  maxUses: number;
  discountBerries: number;
  ttlHours?: number;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireAnyRole(event, ['SELLER', 'ADMIN']);
  const body = await readBody<Body>(event);

  if (!Number.isInteger(body.maxUses) || body.maxUses <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'maxUses must be positive integer' });
  }

  if (!Number.isInteger(body.discountBerries) || body.discountBerries <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'discountBerries must be positive integer' });
  }

  return createGiftCode({
    repository,
    issuerId: user.id,
    maxUses: body.maxUses,
    discountBerries: body.discountBerries,
    ttlHours: body.ttlHours,
  });
});
