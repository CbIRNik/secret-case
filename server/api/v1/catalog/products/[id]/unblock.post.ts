import { createError, getRouterParam } from 'h3';
import { requireModeratorRole } from '~~/server/lib/m1-auth';
import { setCatalogProductBlocked } from '~~/server/lib/m1-catalog';

export default defineEventHandler(async (event) => {
  await requireModeratorRole(event);
  const productId = getRouterParam(event, 'id');
  if (!productId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing product id' });
  }

  const updated = setCatalogProductBlocked(productId, false);
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Product not found' });
  }

  return {
    item: updated,
  };
});
