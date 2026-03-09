import { z } from 'zod';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { normalizeBerries } from '~~/server/lib/berries';
import { validatePromoCode } from '~~/server/lib/m1-discounts';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { trackAbEvent } from '~~/server/lib/ab/tracking';
import { promoCodeSchema, readValidatedBody } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const body = await readValidatedBody(
    event,
    z.object({
      code: promoCodeSchema,
      baseBerries: z.number().min(0).max(1_000_000_000),
    }),
  );

  const validated = await validatePromoCode({
    repository,
    code: body.code,
    baseBerries: normalizeBerries(body.baseBerries),
  });

  await trackAbEvent(event, {
    eventTypeKey: 'promo_applied',
    userId: user.id,
    props: {
      code: validated.code,
      discountBerries: validated.discountBerries,
      baseBerries: normalizeBerries(body.baseBerries),
    },
  });

  return validated;
});
