import { createError, readBody } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { redeemGiftCode } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';

interface Body {
  code: string;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const body = await readBody<Body>(event);

  if (!body.code) {
    throw createError({ statusCode: 400, statusMessage: 'code is required' });
  }

  return redeemGiftCode({
    repository,
    userId: user.id,
    code: body.code,
  });
});
