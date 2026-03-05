import { createError, getRouterParam, readBody } from 'h3';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { findCatalogProductById, updateCatalogProduct } from '~~/server/lib/m1-catalog';

interface Body {
  title?: string;
  priceMinor?: number;
}

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event);
  const productId = getRouterParam(event, 'id');
  if (!productId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing product id' });
  }

  const existing = findCatalogProductById(productId);
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Product not found' });
  }

  if (existing.sellerId !== seller.id && !seller.roles.includes('ADMIN')) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' });
  }

  const body = await readBody<Body>(event);
  if (body.title === undefined && body.priceMinor === undefined) {
    throw createError({ statusCode: 422, statusMessage: 'At least one field must be provided' });
  }

  const title = body.title?.trim();
  if (body.title !== undefined && (!title || title.length < 2)) {
    throw createError({ statusCode: 422, statusMessage: 'title must contain at least 2 characters' });
  }

  if (body.priceMinor !== undefined) {
    const priceMinor = Number(body.priceMinor);
    if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
      throw createError({ statusCode: 422, statusMessage: 'priceMinor must be greater than 0' });
    }
  }

  const updated = updateCatalogProduct({
    id: productId,
    title,
    priceMinor: body.priceMinor !== undefined ? Math.round(Number(body.priceMinor)) : undefined,
  });

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Product not found' });
  }

  return {
    item: updated,
  };
});
