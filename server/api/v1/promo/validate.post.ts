import { createError, readBody } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { validatePromoCode } from '~~/server/lib/m1-discounts';

interface Body {
  code: string;
  baseBerries: number;
}

export default defineEventHandler(async (event) => {
  await requireUser(event);
  const body = await readBody<Body>(event);

  if (!body.code || !Number.isFinite(body.baseBerries) || body.baseBerries < 0) {
    throw createError({ statusCode: 400, statusMessage: 'code and baseBerries are required' });
  }

  return validatePromoCode(body.code, body.baseBerries);
});
