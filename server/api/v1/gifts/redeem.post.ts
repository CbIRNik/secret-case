import { z } from 'zod';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { redeemGiftCode } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { requireAntiFraudPass } from '~~/server/lib/critical/anti-fraud';
import { withIdempotency } from '~~/server/lib/critical/idempotency';
import { trackAbEvent } from '~~/server/lib/ab/tracking';
import { notifyGiftRedeemed } from '~~/server/lib/notifications';
import { promoCodeSchema, readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const body = await readValidatedBody(event, z.object({ code: promoCodeSchema }));

  const result = await withIdempotency(event, repository, {
    route: '/api/v1/gifts/redeem',
    userId: user.id,
    run: async () => {
      await requireAntiFraudPass(event, {
        action: 'GIFT_REDEEM',
        userId: user.id,
      });

      const redeemed = await redeemGiftCode({
        repository,
        userId: user.id,
        code: body.code,
      });

      await trackAbEvent(event, {
        eventTypeKey: 'gift_redeemed',
        userId: user.id,
        props: {
          code: redeemed.code,
          discountBerries: redeemed.discountBerries,
        },
      });

      await notifyGiftRedeemed(event, {
        userId: user.id,
        code: redeemed.code,
        discountBerries: redeemed.discountBerries,
        expiresAt: redeemed.expiresAt,
      });

      return redeemed;
    },
  });

  return result.response;
});
