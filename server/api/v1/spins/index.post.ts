import { createError, getHeader, readBody } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { executeSpin } from '~~/server/lib/m1-spin';
import { getPersistenceRepository } from '~~/server/lib/persistence';

interface SpinBody {
  productIds: string[];
  excludedProductIds?: string[];
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const config = useRuntimeConfig(event);
  const idempotencyKey = getHeader(event, 'idempotency-key');

  if (!idempotencyKey) {
    throw createError({ statusCode: 400, statusMessage: 'Idempotency-Key header is required' });
  }

  const route = '/api/v1/spins';
  const cached = await repository.getIdempotency(route, user.id, idempotencyKey);
  if (cached) {
    return cached.response;
  }

  const body = await readBody<SpinBody>(event);
  if (!Array.isArray(body.productIds) || body.productIds.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'productIds must be non-empty array' });
  }

  const spin = await executeSpin({
    repository,
    userId: user.id,
    productIds: body.productIds,
    excludedProductIds: body.excludedProductIds ?? [],
    commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
    idempotencyKey,
  });

  const response = {
    spin,
    animation: {
      status: 'done',
      durationMs: 800,
    },
  };

  await repository.saveIdempotency({
    key: idempotencyKey,
    route,
    userId: user.id,
    statusCode: 200,
    response,
    createdAt: new Date().toISOString(),
  });

  return response;
});
