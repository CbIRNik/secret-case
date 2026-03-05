import { createError, readBody } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { validatePromoCode } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';

interface Body {
  code: string;
  baseBerries: number;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  await requireBuyerRole(event);
  const body = await readBody<Body>(event);

  if (!body.code || !Number.isFinite(body.baseBerries) || body.baseBerries < 0) {
    throw createError({ statusCode: 400, statusMessage: 'code and baseBerries are required' });
  }

  return validatePromoCode({
    repository,
    code: body.code,
    baseBerries: body.baseBerries,
  });
});
