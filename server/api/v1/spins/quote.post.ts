import { createError, readBody } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { quoteSpin } from '~~/server/lib/m1-spin';

interface QuoteBody {
  productIds: string[];
  excludedProductIds?: string[];
}

export default defineEventHandler(async (event) => {
  await requireUser(event);
  const config = useRuntimeConfig(event);
  const body = await readBody<QuoteBody>(event);

  if (!Array.isArray(body.productIds) || body.productIds.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'productIds must be non-empty array' });
  }

  return quoteSpin({
    productIds: body.productIds,
    excludedProductIds: body.excludedProductIds ?? [],
    commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
  });
});
