import { createError, readBody } from 'h3';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { redeemGiftCode } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';

interface Body {
  code: string;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const body = await readBody<Body>(event);

  if (!body.code) {
    throw createError({ statusCode: 400, statusMessage: 'code is required' });
  }

  requireAntiFraudPass(event, {
    action: 'GIFT_REDEEM',
    userId: user.id,
  });

  const result = await withIdempotency(event, repository, {
    route: '/api/v1/gifts/redeem',
    userId: user.id,
    run: async () =>
      redeemGiftCode({
        repository,
        userId: user.id,
        code: body.code,
      }),
  });

  return result.response;
});
